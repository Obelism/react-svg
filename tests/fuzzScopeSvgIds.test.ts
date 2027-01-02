import { describe, expect, it } from "vitest"
import { scopeSvgIds } from "../src/_shared/scopeSvgIds"

// The previous implementation, verbatim, as the oracle for a differential fuzz.
const ATTRIBUTE_ORACLE =
	/(\s+)([^\s=/>]+)(\s*=\s*)(?:(")([^"]*)(")|(')([^']*)('))/g

const attributeOf = (
	match: RegExpExecArray,
): { quote: string; value: string } => {
	const quoted = match[4] !== undefined
	return {
		quote: (quoted ? match[4] : match[7]) as string,
		value: (quoted ? match[5] : match[8]) as string,
	}
}

const TOKEN_ORACLE = new RegExp(
	[
		"<!--[\\s\\S]*?-->",
		"<!\\[CDATA\\[[\\s\\S]*?\\]\\]>",
		"<style(?=[\\s>/])(?:\"[^\"]*\"|'[^']*'|[^'\">])*>[\\s\\S]*?<\\/style\\s*>",
		"<[A-Za-z](?:\"[^\"]*\"|'[^']*'|[^'\">])*>",
		"<[^>]*>",
	].join("|"),
	"gi",
)

type OracleAttribute = (name: string, value: string) => string
type OracleStyle = (css: string) => string

const rewriteAttributesOracle = (
	tag: string,
	onAttribute: OracleAttribute,
): string => {
	ATTRIBUTE_ORACLE.lastIndex = 0
	let out = ""
	let last = 0
	let match = ATTRIBUTE_ORACLE.exec(tag)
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
		match = ATTRIBUTE_ORACLE.exec(tag)
	}
	return out + tag.slice(last)
}

const rewriteStyleTagOracle = (
	tag: string,
	onAttribute: OracleAttribute,
	onStyle: OracleStyle,
) => {
	const open = tag.indexOf(">")
	const openTag = tag.slice(0, open + 1)
	const body = tag.slice(open + 1, tag.lastIndexOf("</"))
	const cdata = /^(\s*<!\[CDATA\[)([\s\S]*?)(\]\]>\s*)$/.exec(body)
	const css = cdata
		? (cdata[1] as string) + onStyle(cdata[2] as string) + (cdata[3] as string)
		: onStyle(body)
	return `${rewriteAttributesOracle(openTag, onAttribute)}${css}</style>`
}

const walkOracle = (
	markup: string,
	onAttribute: OracleAttribute,
	onStyle: OracleStyle,
): string => {
	TOKEN_ORACLE.lastIndex = 0
	let out = ""
	let last = 0
	let match = TOKEN_ORACLE.exec(markup)
	while (match !== null) {
		const token = match[0]
		out += markup.slice(last, match.index)
		if (/^<style[\s>/]/i.test(token)) {
			out += rewriteStyleTagOracle(token, onAttribute, onStyle)
		} else if (/^<[A-Za-z]/.test(token)) {
			out += rewriteAttributesOracle(token, onAttribute)
		} else {
			out += token
		}
		last = match.index + token.length
		match = TOKEN_ORACLE.exec(markup)
	}
	return out + markup.slice(last)
}

const hashUrlOracle = (url: string): string => {
	let hash = 2166136261
	for (let i = 0; i < url.length; i++) {
		hash ^= url.charCodeAt(i)
		hash = Math.imul(hash, 16777619)
	}
	return (hash >>> 0).toString(36)
}

const URL_REF_ORACLE = /url\(\s*(?:["']|&quot;|&apos;)?#([^"')&;\s]+)/g
const SELECTOR_ORACLE = /#([A-Za-z_][\w-]*)(?=[^{};]*\{)/g

const mapUrlRefsOracle = (text: string, onId: (id: string) => string): string =>
	text.replace(URL_REF_ORACLE, (whole, id: string) =>
		whole.replace(`#${id}`, () => `#${onId(id)}`),
	)

const ARIA_REFS_ORACLE =
	/^aria-(?:activedescendant|controls|describedby|details|errormessage|flowto|labelledby|owns)$/

const mapRefsOracle = (
	name: string,
	value: string,
	onId: (id: string) => string,
): string => {
	if (name === "href" || name === "xlink:href")
		return value.startsWith("#") ? `#${onId(value.slice(1))}` : value
	if (ARIA_REFS_ORACLE.test(name))
		return value.replace(/\S+/g, (id) => onId(id))
	if (name === "begin" || name === "end")
		return value.replace(
			/(^|;)(\s*)([^\s;.+\-\d][^;.]*)(?=\.)/g,
			(_whole, separator: string, space: string, id: string) =>
				`${separator}${space}${onId(id)}`,
		)
	return mapUrlRefsOracle(value, onId)
}

const scopeSvgIdsOracle = (markup: string, url: string): string => {
	const declared = new Set<string>()
	const referenced = new Set<string>()
	const collect = (id: string): string => {
		referenced.add(id)
		return id
	}

	walkOracle(
		markup,
		(name, value) => {
			if (name === "id") declared.add(value)
			else mapRefsOracle(name, value, collect)
			return value
		},
		(css) => mapUrlRefsOracle(css, collect),
	)

	const renamedIds = new Set<string>()
	for (const id of declared) if (referenced.has(id)) renamedIds.add(id)
	if (renamedIds.size === 0) return markup

	const prefix = `_${hashUrlOracle(url)}-`
	const renamed = (id: string): string =>
		renamedIds.has(id) ? `${prefix}${id}` : id

	return walkOracle(
		markup,
		(name, value) =>
			name === "id" ? renamed(value) : mapRefsOracle(name, value, renamed),
		(css) =>
			mapUrlRefsOracle(css, renamed).replace(
				SELECTOR_ORACLE,
				(_whole, id: string) => `#${renamed(id)}`,
			),
	)
}

// ——— seeded random markup generator ———

let seed = 0x2f6e2b1
const rand = (): number => {
	seed = (seed * 1103515245 + 12345) & 0x7fffffff
	return seed / 0x7fffffff
}
const pick = <T>(items: readonly T[]): T =>
	items[Math.floor(rand() * items.length)] as T

const ATTRS = [
	' id="g"',
	" id='a'",
	' id = "a.b$$+c"',
	' id=""',
	" data-id='g'",
	' fill="#fff"',
	' fill="#abc"',
	' fill="url(#g)"',
	" fill='url( \"#a\")'",
	' fill="url(&quot;#g&quot;)"',
	' fill="url(&apos;#a&apos;)"',
	' stroke="url(#a1)"',
	' href="#g"',
	' xlink:href="#a"',
	' href="other.svg#g"',
	' href="#g-2"',
	" href='#t'",
	' aria-labelledby="g g2"',
	" aria-owns='x g'",
	' aria-describedby="a.b$$+c"',
	' aria-errormessage="t"',
	' aria-bogus="g"',
	' begin="0.5s; g.click"',
	' end="a.end+1s;b.mouseover"',
	' begin="1.5s"',
	' begin="g.mouseover"',
	' d="M0 0h1v1H0z"',
	' d="M0 0c1 2 3 4z"',
	' data-x="1 > 2"',
	" data-y='a=>b'",
	" data-z=\" id='g'\"",
	' opacity="0.5"',
	' width="10"',
	' viewBox="0 0 10 10"',
	' transform="translate(1 2)"',
	' xmlns="http://www.w3.org/2000/svg"',
	' = "x"',
	" ab =x",
	' q="x',
	" begin",
	" end",
	" id",
	// exotic \s: a charCode test that narrows the class would misparse these
	' id\u00A0="g"',
	" id\u2003='a'",
	' fill\u2028="url(#a)"',
	' xlink:href\uFEFF="#g"',
]

const TAGS = [
	"rect",
	"g",
	"path",
	"linearGradient",
	"stop",
	"use",
	"set",
	"title",
	"svg",
	"x",
	"re=ct",
	"STYLE",
	"style",
	"script",
	"foreignObject",
	"image",
]

const TEXTS = [
	"T",
	"hello",
	' id="x"',
	"  ",
	"\n\t",
	">",
	"&#65;",
	"&amp;",
	"a < b",
]

const STYLE_BODIES = [
	".k{fill:url(#a)} #a{fill:red}",
	"#a .k{fill:#a0b}",
	"@media (min-width:1px){#a{fill:red}}",
	"<![CDATA[ #a{fill:red} ]]>",
	"<![CDATA[ .x{fill:#abc} ]]>",
	"#a:hover{fill:red}",
	".x{fill:#abc}",
	"",
	"url(#g) url('#a')",
]

const EXOTIC_SPACES = ["\u00A0", "\u2003", "\u2028", "\uFEFF"]

const rawTag = (): string => {
	const name = pick(TAGS)
	let tag = `<${name}`
	const count = Math.floor(rand() * 4)
	for (let i = 0; i < count; i++) tag += pick(ATTRS)
	tag += rand() < 0.15 ? "/>" : ">"
	if (name.toLowerCase() === "style" && rand() < 0.5) {
		tag += pick(STYLE_BODIES)
		tag += "</style>"
	}
	return tag
}

const piece = (): string => {
	const roll = rand()
	if (roll < 0.55) return rawTag()
	if (roll < 0.6)
		// a style token with exotic `\s` where its grammar allows whitespace
		return `<style${pick(EXOTIC_SPACES)}>${pick(STYLE_BODIES)}</style>`
	if (roll < 0.62) return `</${pick(TAGS)}>`
	if (roll < 0.7) return `<!-- ${pick(TEXTS)} ${pick(ATTRS)} -->`
	if (roll < 0.76) return `<![CDATA[ ${pick(TEXTS)} ${pick(ATTRS)} ]]>`
	return pick(TEXTS)
}

const sample = (): string => {
	let markup = "<svg"
	for (let i = 0; i < 3; i++) markup += pick(ATTRS)
	markup += ">"
	const parts = Math.floor(rand() * 12)
	for (let i = 0; i < parts; i++) markup += piece()
	markup += "</svg>"
	return markup
}

describe("scopeSvgIds differential fuzz", () => {
	it("matches the previous implementation byte for byte", () => {
		const urls = ["/icons/a.svg", "/hero/x.svg", "b.svg"]
		let renamed = 0
		for (let i = 0; i < 20_000; i++) {
			const markup = sample()
			const url = pick(urls)
			const expected = scopeSvgIdsOracle(markup, url)
			const actual = scopeSvgIds(markup, url)
			if (expected !== markup) renamed++
			expect(actual).toBe(expected)
		}
		console.log(`fuzz: ${renamed} of 20000 samples renamed`)
	})
})
