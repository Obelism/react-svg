type OnAttribute = (name: string, value: string, hasUrl: boolean) => string
type OnStyle = (css: string) => string

const ATTRIBUTE = /(?:\s+)([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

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

const CDATA_WRAPPED = /^(\s*<!\[CDATA\[)([\s\S]*?)(\]\]>\s*)$/

/**
 * Necessary bytes for a rename: an `id` attribute, and a value or css that can
 * reference one. Both are supersets of what the walk would find, so they only
 * ever skip work, never change it. Most icon files have neither and skip the
 * walk entirely; anchored to `href`, the hash form also stays a superset while
 * hex colours stop tripping it.
 */
const ID_ATTRIBUTE = /\sid\s*=/
const HASH_VALUE = /href\s*=\s*["']#/
const TIMING_ATTRIBUTE = /\s(?:begin|end)\s*=/
const URL_FUNCTION = /url\(/
const ARIA_PREFIX = /aria-/

/**
 * The same question per tag, asked of every gate pattern above at once: does
 * it declare an id or hold any reference? One scan answers it, and a boring
 * tag — the vast majority — skips its attribute walk entirely. Built from
 * the gate patterns, so a reference kind added to one gate reaches both.
 */
const INTERESTING_TAG = new RegExp(
	[ID_ATTRIBUTE, TIMING_ATTRIBUTE, HASH_VALUE, ARIA_PREFIX, URL_FUNCTION]
		.map((pattern) => pattern.source)
		.join("|"),
)

const foldCase = (code: number): number =>
	code >= 65 && code <= 90 ? code + 32 : code

/** The exact `\s` class, so a charCode test accepts what the regexes above do. */
const isSpaceCode = (code: number): boolean =>
	code === 0x20 ||
	(code >= 0x09 && code <= 0x0d) ||
	code === 0xa0 ||
	code === 0x1680 ||
	(code >= 0x2000 && code <= 0x200a) ||
	code === 0x2028 ||
	code === 0x2029 ||
	code === 0x202f ||
	code === 0x205f ||
	code === 0x3000 ||
	code === 0xfeff

/** `/^<style[\s>/]/i`, whose fold and `\s` the charCodes above mirror. */
const isStyleToken = (token: string): boolean => {
	if (
		foldCase(token.charCodeAt(0)) !== 60 /* < */ ||
		foldCase(token.charCodeAt(1)) !== 115 /* s */ ||
		foldCase(token.charCodeAt(2)) !== 116 /* t */ ||
		foldCase(token.charCodeAt(3)) !== 121 /* y */ ||
		foldCase(token.charCodeAt(4)) !== 108 /* l */ ||
		foldCase(token.charCodeAt(5)) !== 101 /* e */
	) {
		return false
	}
	const seventh = token.charCodeAt(6)
	return (
		seventh === 62 /* > */ || seventh === 47 /* / */ || isSpaceCode(seventh)
	)
}

const isTagToken = (token: string): boolean => {
	const code = token.charCodeAt(1)
	return (code >= 65 && code <= 90) || (code >= 97 && code <= 122)
}

/**
 * The attributes of one tag the caller already found interesting. Everything
 * it does not touch stays byte for byte.
 */
const rewriteAttributes = (tag: string, onAttribute: OnAttribute): string => {
	const hasUrl = URL_FUNCTION.test(tag)

	ATTRIBUTE.lastIndex = 0
	let out = ""
	let last = 0
	let clean = true
	let match = ATTRIBUTE.exec(tag)

	while (match !== null) {
		const name = match[1] as string
		const value = (match[2] ?? match[3]) as string
		const next = onAttribute(name, value, hasUrl)
		const end = match.index + match[0].length

		if (next !== value) {
			// The opening quote: everything the match covers before it stays.
			const quoteAt = end - value.length - 2
			const quote = tag[quoteAt] as string
			if (clean) {
				out = tag.slice(0, quoteAt)
				clean = false
			} else {
				out += tag.slice(last, quoteAt)
			}
			out += quote + next + quote
			last = end
		}

		match = ATTRIBUTE.exec(tag)
	}

	return clean ? tag : out + tag.slice(last)
}

const processStyleTag = (
	tag: string,
	onAttribute: OnAttribute,
	onStyle: OnStyle,
	rewrite: boolean,
): string => {
	const open = tag.indexOf(">")
	const openTag = tag.slice(0, open + 1)
	const head = rewriteAttributes(openTag, onAttribute)
	const body = tag.slice(open + 1, tag.lastIndexOf("</"))
	const cdata = CDATA_WRAPPED.exec(body)
	const css = cdata
		? (cdata[1] as string) + onStyle(cdata[2] as string) + (cdata[3] as string)
		: onStyle(body)

	return rewrite ? `${head}${css}</style>` : tag
}

/**
 * One pass over the markup, leaving everything it does not touch byte for
 * byte. Both passes walk the same tokens in the same order, so the collect
 * pass records where the interesting tags sit and the rewrite pass consults
 * that list instead of scanning for them again.
 */
const walk = (
	markup: string,
	onAttribute: OnAttribute,
	onStyle: OnStyle,
	rewrite: boolean,
	interestingOffsets: number[],
): string => {
	TOKEN.lastIndex = 0
	let out = ""
	let last = 0
	let clean = true
	let cursor = 0
	let match = TOKEN.exec(markup)

	while (match !== null) {
		const token = match[0]
		const index = match.index
		let next = token

		if (isStyleToken(token)) {
			// style bodies and selectors can always change in a rewrite
			if (rewrite) {
				if (interestingOffsets[cursor] === index) cursor++
			} else {
				interestingOffsets.push(index)
			}
			next = processStyleTag(token, onAttribute, onStyle, rewrite)
		} else if (isTagToken(token)) {
			if (rewrite) {
				if (interestingOffsets[cursor] === index) {
					cursor++
					next = rewriteAttributes(token, onAttribute)
				}
			} else if (INTERESTING_TAG.test(token)) {
				interestingOffsets.push(index)
				next = rewriteAttributes(token, onAttribute)
			}
		}

		if (rewrite && next !== token) {
			if (clean) {
				out = markup.slice(0, index)
				clean = false
			} else {
				out += markup.slice(last, index)
			}
			out += next
			last = index + token.length
		}

		match = TOKEN.exec(markup)
	}

	return clean ? markup : out + markup.slice(last)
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
const ID_TOKENS = /\S+/g
const TIMING_ID = /(^|;)(\s*)([^\s;.+\-\d][^;.]*)(?=\.)/g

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
	hasUrl: boolean,
): string => {
	if (name === "href" || name === "xlink:href")
		return value.charCodeAt(0) === 35 ? `#${onId(value.slice(1))}` : value
	const head = name.charCodeAt(0)
	if (head === 97 && ARIA_REFS.test(name))
		return value.replace(ID_TOKENS, (id) => onId(id))
	if ((head === 98 || head === 101) && (name === "begin" || name === "end"))
		// A leading digit or sign is a time offset such as `0.5s`, not an id.
		return value.replace(
			TIMING_ID,
			(_whole, separator: string, space: string, id: string) =>
				`${separator}${space}${onId(id)}`,
		)
	return hasUrl && URL_FUNCTION.test(value) ? mapUrlRefs(value, onId) : value
}

/**
 * Renames the ids a file both declares and references to `_<hash(url)>-<id>`,
 * so two files that call a gradient `a` no longer collide on the page.
 * Unreferenced ids are left alone: they are targeted from outside the file.
 */
export const scopeSvgIds = (markup: string, url: string): string => {
	if (!ID_ATTRIBUTE.test(markup)) return markup
	if (
		!URL_FUNCTION.test(markup) &&
		!HASH_VALUE.test(markup) &&
		!ARIA_PREFIX.test(markup) &&
		!TIMING_ATTRIBUTE.test(markup)
	) {
		return markup
	}

	const declared = new Set<string>()
	const referenced = new Set<string>()
	const collect = (id: string): string => {
		referenced.add(id)
		return id
	}
	const interestingOffsets: number[] = []

	walk(
		markup,
		(name, value, hasUrl) => {
			if (name === "id") {
				declared.add(value)
				return value
			}
			return mapRefs(name, value, collect, hasUrl)
		},
		(css) => {
			if (URL_FUNCTION.test(css)) mapUrlRefs(css, collect)
			return css
		},
		false,
		interestingOffsets,
	)

	const renamedIds = new Set<string>()
	for (const id of declared) if (referenced.has(id)) renamedIds.add(id)
	if (renamedIds.size === 0) return markup

	const prefix = `_${hashUrl(url)}-`
	const renamed = (id: string): string =>
		renamedIds.has(id) ? `${prefix}${id}` : id

	return walk(
		markup,
		(name, value, hasUrl) =>
			name === "id" ? renamed(value) : mapRefs(name, value, renamed, hasUrl),
		(css) => {
			let out = css
			if (URL_FUNCTION.test(out)) out = mapUrlRefs(out, renamed)
			if (out.includes("#"))
				out = out.replace(SELECTOR, (_whole, id: string) => `#${renamed(id)}`)
			return out
		},
		true,
		interestingOffsets,
	)
}
