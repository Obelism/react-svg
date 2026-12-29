import { openTagEnd, parseOpenTag, rootStart, scanMarkup } from "./parseTags"

const VALID_ID = /^[A-Za-z_][\w-]*$/

const URL_IN_VALUE = /url\(/i

const SMIL = new Set(["animate", "animateTransform", "animateMotion", "set"])

/** `svg:href` is an href; `xlink:href` too. */
const localName = (name: string): string =>
	name.slice(name.lastIndexOf(":") + 1)

const isHref = (attribute: string): boolean =>
	localName(attribute).toLowerCase() === "href"

/** A doctype with an internal subset can declare entities. */
const DOCTYPE_WITH_SUBSET = /<!doctype[^>]*\[/i

export type DirectPlan =
	| { ok: true; id: string; source: string | null }
	| { ok: false; reason: string }

type Analysis = { unsafe: string } | { ids: Set<string> }

const analyse = (source: string, from: number): Analysis => {
	const ids = new Set<string>()
	let at = from

	for (;;) {
		const tag = scanMarkup(source, at)
		if (tag.end === at) break
		at = tag.end

		if (tag.kind === "ignored" || tag.kind === "close" || tag.kind === "text") {
			continue
		}

		const lower = localName(tag.name).toLowerCase()

		if (lower === "style") return { unsafe: "uses a <style> element" }
		if (SMIL.has(localName(tag.name))) {
			return { unsafe: `animates with <${tag.name}>` }
		}
		if (lower === "script") return { unsafe: "contains a <script>" }
		if (lower === "foreignobject") return { unsafe: "contains <foreignObject>" }
		if (lower === "image") return { unsafe: "contains an <image>" }

		for (const [attribute, value] of Object.entries(tag.attributes)) {
			const name = localName(attribute).toLowerCase()

			if (name === "id") ids.add(value)

			if (isHref(attribute)) {
				if (!value.trim().startsWith("#")) {
					return { unsafe: `references another file with ${attribute}` }
				}
				continue
			}

			if (URL_IN_VALUE.test(value)) {
				return { unsafe: "uses url(#…), which Safari doesn't resolve" }
			}
		}
	}

	return { ids }
}

const pickId = (wanted: string, ids: Set<string>): string => {
	if (!ids.has(wanted)) return wanted
	for (let n = 1; ; n++) {
		const candidate = `${wanted}-${n}`
		if (!ids.has(candidate)) return candidate
	}
}

/**
 * Whether an svg file can be referenced directly, and with which root id.
 * `source` is the file with that id inserted, or null when it already has one.
 */
export const planDirectSvg = (source: string): DirectPlan => {
	const start = rootStart(source)
	const root = start === -1 ? null : parseOpenTag(source, start)
	if (root?.name !== "svg") {
		return { ok: false, reason: "has no <svg> root" }
	}

	const openEnd = openTagEnd(source, start)
	if (openEnd === -1)
		return { ok: false, reason: "the root tag is not well-formed" }

	if (DOCTYPE_WITH_SUBSET.test(source)) {
		return {
			ok: false,
			reason: "has a doctype subset, which can define entities",
		}
	}

	const result = analyse(source, openEnd)
	if ("unsafe" in result) return { ok: false, reason: result.unsafe }

	const rootId = root.attributes.id
	if (rootId !== undefined && VALID_ID.test(rootId)) {
		return { ok: true, id: rootId, source: null }
	}

	const id = pickId("icon", result.ids)
	const at = start + "<svg".length
	return {
		ok: true,
		id,
		source: `${source.slice(0, at)} id="${id}"${source.slice(at)}`,
	}
}
