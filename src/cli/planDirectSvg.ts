import type { XmlDocument, XmlElement } from "./readXml"
import { readXml } from "./readXml"

const SVG_NS = "http://www.w3.org/2000/svg"

const VALID_ID = /^[A-Za-z_][\w-]*$/

const SMIL = new Set([
	"animate",
	"animateTransform",
	"animateMotion",
	"set",
	"discard",
	"mpath",
])

const localName = (name: string): string =>
	name.slice(name.lastIndexOf(":") + 1)

/** `\72 ` → `r`, `\X` → `X`. */
const CSS_ESCAPE = /\\([0-9a-fA-F]{1,6})[ \t\n\r\f]?|\\([\s\S])/g
const CSS_COMMENT = /\/\*[\s\S]*?\*\//g
const CSS_URL = /url\(/i

const isHref = (name: string): boolean =>
	name === "href" || localName(name).toLowerCase() === "href"

const decodeCssEscapes = (value: string): string =>
	value.replace(CSS_ESCAPE, (_match, hex, char) => {
		if (hex !== undefined) {
			const code = parseInt(hex, 16)
			return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ""
		}
		return char as string
	})

/**
 * Whether a value could be read as `url(`: character references are already
 * decoded; CSS comments and backslash escapes are removed or decoded here.
 */
const usesUrlFunction = (value: string): boolean =>
	CSS_URL.test(decodeCssEscapes(value.replace(CSS_COMMENT, "")))

export type DirectPlan =
	| { ok: true; id: string; rewritten: string | null }
	| { ok: false; reason: string }

export const unsafeReason = (elements: XmlElement[]): string | null => {
	for (const { name, attributes } of elements) {
		const lower = localName(name).toLowerCase()

		if (lower === "style") return "uses a <style> element"
		if (SMIL.has(localName(name))) return `animates with <${name}>`
		if (lower === "script") return "contains a <script>"
		if (lower === "foreignobject") return "contains <foreignObject>"
		if (lower === "image") return "contains an <image>"
		if (attributes.xmlns !== undefined && attributes.xmlns !== SVG_NS) {
			return "switches to another default namespace"
		}

		for (const [attribute, value] of Object.entries(attributes)) {
			if (isHref(attribute)) {
				if (!value.trim().startsWith("#")) {
					return `references another file with ${attribute}`
				}
				continue
			}
			if (usesUrlFunction(value)) {
				return "uses url(#…), which Safari doesn't resolve"
			}
		}
	}
	return null
}

const pickId = (ids: Set<string>): string => {
	if (!ids.has("icon")) return "icon"
	for (let n = 1; ; n++) {
		const candidate = `icon-${n}`
		if (!ids.has(candidate)) return candidate
	}
}

export const readDirectSvg = (
	source: string,
): { ok: true; document: XmlDocument } | { ok: false; reason: string } => {
	const read = readXml(source)
	if (!read.ok) return read
	const { root } = read.document

	if (root.name !== "svg") return { ok: false, reason: "has no <svg> root" }
	if (root.attributes.xmlns !== SVG_NS) {
		return { ok: false, reason: "has no xmlns" }
	}
	return read
}

/**
 * Whether an svg file can be referenced directly, and with which root id.
 * `rewritten` is the file with that id inserted, or null when it already has one.
 */
export const planDirectSvg = (source: string): DirectPlan => {
	const read = readDirectSvg(source)
	if (!read.ok) return { ok: false, reason: read.reason }
	const { root, elements } = read.document

	const ids = new Set<string>()
	for (const { attributes } of elements) {
		if (attributes.id !== undefined) ids.add(attributes.id)
	}

	const rootId = root.attributes.id
	if (rootId !== undefined) {
		if (!VALID_ID.test(rootId)) {
			return { ok: false, reason: `has an unusable root id "${rootId}"` }
		}
		let usedElsewhere = false
		for (const element of elements) {
			if (element !== root && element.attributes.id === rootId) {
				usedElsewhere = true
				break
			}
		}
		if (usedElsewhere) {
			return {
				ok: false,
				reason: `uses the root id "${rootId}" on another element`,
			}
		}
	}

	const unsafe = unsafeReason(elements)
	if (unsafe) return { ok: false, reason: unsafe }

	if (rootId !== undefined) return { ok: true, id: rootId, rewritten: null }

	const id = pickId(ids)
	const rewritten = `${source.slice(0, root.nameEnd)} id="${id}"${source.slice(root.nameEnd)}`
	const recheck = readXml(rewritten)
	if (!recheck.ok || recheck.document.root.attributes.id !== id) {
		return { ok: false, reason: "cannot add an id to the root safely" }
	}
	return { ok: true, id, rewritten }
}
