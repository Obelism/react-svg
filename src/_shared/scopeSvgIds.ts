type OnAttribute = (name: string, value: string) => string
type OnStyle = (css: string) => string

const ATTRIBUTE = /(\s+)([^\s=/>]+)(\s*=\s*)(?:(")([^"]*)(")|(')([^']*)('))/g

/** Groups in ATTRIBUTE: 1 space, 2 name, 3 `=`, 4-6 double-quoted, 7-9 single-quoted. */
const attributeOf = (match: RegExpExecArray) => {
	const quoted = match[4] !== undefined
	return {
		quote: (quoted ? match[4] : match[7]) as string,
		value: (quoted ? match[5] : match[8]) as string,
	}
}

const TOKEN = new RegExp(
	[
		"<!--[\\s\\S]*?-->",
		"<!\\[CDATA\\[[\\s\\S]*?\\]\\]>",
		"<style(?=[\\s>/])(?:\"[^\"]*\"|'[^']*'|[^'\">])*>[\\s\\S]*?<\\/style\\s*>",
		"<[A-Za-z](?:\"[^\"]*\"|'[^']*'|[^'\">])*>",
		"<[^>]*>",
	].join("|"),
	"gi",
)

const rewriteAttributes = (tag: string, onAttribute: OnAttribute): string => {
	ATTRIBUTE.lastIndex = 0
	let out = ""
	let last = 0
	let match = ATTRIBUTE.exec(tag)
	while (match !== null) {
		const name = match[2] as string
		const { quote, value } = attributeOf(match)
		const next = onAttribute(name, value)
		out +=
			tag.slice(last, (match.index as number) + (match[1] as string).length) +
			name +
			match[3] +
			quote +
			next +
			quote
		last = match.index + match[0].length
		match = ATTRIBUTE.exec(tag)
	}
	return out + tag.slice(last)
}

const rewriteStyleTag = (
	tag: string,
	onAttribute: OnAttribute,
	onStyle: OnStyle,
): string => {
	const open = tag.indexOf(">")
	const openTag = tag.slice(0, open + 1)
	const body = tag.slice(open + 1, tag.lastIndexOf("</"))
	const cdata = /^(\s*<!\[CDATA\[)([\s\S]*?)(\]\]>\s*)$/.exec(body)
	const css = cdata
		? (cdata[1] as string) + onStyle(cdata[2] as string) + cdata[3]
		: onStyle(body)
	return `${rewriteAttributes(openTag, onAttribute)}${css}</style>`
}

/** One pass over the markup, leaving everything it does not touch byte for byte. */
const walk = (
	markup: string,
	onAttribute: OnAttribute,
	onStyle: OnStyle,
): string => {
	TOKEN.lastIndex = 0
	let out = ""
	let last = 0
	let match = TOKEN.exec(markup)
	while (match !== null) {
		const token = match[0]
		out += markup.slice(last, match.index)
		if (/^<style[\s>/]/i.test(token)) {
			out += rewriteStyleTag(token, onAttribute, onStyle)
		} else if (/^<[A-Za-z]/.test(token)) {
			out += rewriteAttributes(token, onAttribute)
		} else {
			out += token
		}
		last = match.index + token.length
		match = TOKEN.exec(markup)
	}
	return out + markup.slice(last)
}

const hashUrl = (url: string): string => {
	let hash = 2166136261
	for (let i = 0; i < url.length; i++) {
		hash ^= url.charCodeAt(i)
		hash = Math.imul(hash, 16777619)
	}
	return (hash >>> 0).toString(36)
}

const URL_REF = /url\(\s*(?:["']|&quot;|&apos;)?#([^"')&;\s]+)/g
const SELECTOR = /#([A-Za-z_][\w-]*)(?=[^{};]*\{)/g

const mapUrlRefs = (text: string, onId: (id: string) => string): string =>
	text.replace(URL_REF, (whole, id: string) =>
		whole.replace(`#${id}`, () => `#${onId(id)}`),
	)

const ARIA_REFS =
	/^aria-(?:activedescendant|controls|describedby|details|errormessage|flowto|labelledby|owns)$/

/** The attribute's value with every id it references passed through `onId`. */
const mapRefs = (
	name: string,
	value: string,
	onId: (id: string) => string,
): string => {
	if (name === "href" || name === "xlink:href")
		return value.startsWith("#") ? `#${onId(value.slice(1))}` : value
	if (ARIA_REFS.test(name)) return value.replace(/\S+/g, (id) => onId(id))
	if (name === "begin" || name === "end")
		// A leading digit or sign is a time offset such as `0.5s`, not an id.
		return value.replace(
			/(^|;)(\s*)([^\s;.+\-\d][^;.]*)(?=\.)/g,
			(_whole, separator: string, space: string, id: string) =>
				`${separator}${space}${onId(id)}`,
		)
	return mapUrlRefs(value, onId)
}

/**
 * Renames the ids a file both declares and references to `_<hash(url)>-<id>`,
 * so two files that call a gradient `a` no longer collide on the page.
 * Unreferenced ids are left alone: they are targeted from outside the file.
 */
export const scopeSvgIds = (markup: string, url: string): string => {
	const declared = new Set<string>()
	const referenced = new Set<string>()
	const collect = (id: string): string => {
		referenced.add(id)
		return id
	}

	walk(
		markup,
		(name, value) => {
			if (name === "id") declared.add(value)
			else mapRefs(name, value, collect)
			return value
		},
		(css) => mapUrlRefs(css, collect),
	)

	const renamedIds = new Set<string>()
	for (const id of declared) if (referenced.has(id)) renamedIds.add(id)
	if (renamedIds.size === 0) return markup

	const prefix = `_${hashUrl(url)}-`
	const renamed = (id: string): string =>
		renamedIds.has(id) ? `${prefix}${id}` : id

	return walk(
		markup,
		(name, value) =>
			name === "id" ? renamed(value) : mapRefs(name, value, renamed),
		(css) =>
			mapUrlRefs(css, renamed).replace(
				SELECTOR,
				(_whole, id: string) => `#${renamed(id)}`,
			),
	)
}
