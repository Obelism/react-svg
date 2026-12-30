import { describe, expect, it } from "vitest"

import { scopeSvgIds } from "../src/_shared/scopeSvgIds"

const scoped = (markup: string, url = "/icons/a.svg") =>
	scopeSvgIds(markup, url)

/** The prefix a url scopes its ids with, read off one rewritten id. */
const prefixFor = (url = "/icons/a.svg") => {
	const out = scopeSvgIds('<linearGradient id="x"/><rect fill="url(#x)"/>', url)
	const match = out.match(/id="([^"]+)"/)
	return (match?.[1] ?? "").replace(/x$/, "")
}

describe("scopeSvgIds", () => {
	it("is stable for a url across calls", () => {
		expect(prefixFor()).toBe(prefixFor())
		expect(prefixFor()).not.toBe(prefixFor("/icons/b.svg"))
	})

	it("leaves markup without ids or references untouched", () => {
		const markup =
			'<svg><style>.a{fill:#fff}</style><path d="M0 0h1v1H0z" fill="#ff0000"/></svg>'
		expect(scoped(markup)).toBe(markup)
	})

	it("renames an id that is declared and referenced with url(#x)", () => {
		const p = prefixFor()
		expect(scoped('<linearGradient id="g"/><rect fill="url(#g)"/>')).toBe(
			`<linearGradient id="${p}g"/><rect fill="url(#${p}g)"/>`,
		)
	})

	it("handles quoted url references", () => {
		const p = prefixFor()
		expect(
			scoped(
				'<linearGradient id="g"/><rect fill="url(\'#g\')"/><rect fill="url(&quot;#g&quot;)"/><rect fill="url(&apos;#g&apos;)"/>',
			),
		).toBe(
			`<linearGradient id="${p}g"/><rect fill="url('#${p}g')"/><rect fill="url(&quot;#${p}g&quot;)"/><rect fill="url(&apos;#${p}g&apos;)"/>`,
		)
	})

	it("handles href and xlink:href references that are exactly #x", () => {
		const p = prefixFor()
		expect(
			scoped('<linearGradient id="g"/><use href="#g"/><use xlink:href="#g"/>'),
		).toBe(
			`<linearGradient id="${p}g"/><use href="#${p}g"/><use xlink:href="#${p}g"/>`,
		)
	})

	it("does not count an href that points elsewhere", () => {
		const markup =
			'<linearGradient id="g"/><use href="other.svg#g"/><use href="#g-2"/>'
		expect(scoped(markup)).toBe(markup)
	})

	it("leaves unreferenced ids alone", () => {
		const markup = '<g id="layer1"><path id="p" d="M0 0"/></g>'
		expect(scoped(markup)).toBe(markup)
	})

	it("only renames an id when both declared and referenced", () => {
		expect(scoped('<path id="only"/><rect fill="url(#other)"/>')).toBe(
			'<path id="only"/><rect fill="url(#other)"/>',
		)
	})

	it("handles single-quoted id attributes, but not data-id", () => {
		const p = prefixFor()
		expect(
			scoped(`<linearGradient id='g'/><rect data-id='g' fill='url(#g)'/>`),
		).toBe(`<linearGradient id='${p}g'/><rect data-id='g' fill='url(#${p}g)'/>`)
	})

	it("does not rename an id that is only used by a style selector", () => {
		const markup = '<style>#g{fill:red}</style><linearGradient id="g"/>'
		expect(scoped(markup)).toBe(markup)
	})

	it.each([
		"aria-activedescendant",
		"aria-controls",
		"aria-describedby",
		"aria-details",
		"aria-errormessage",
		"aria-flowto",
		"aria-labelledby",
		"aria-owns",
	])("renames an id that is only referenced by %s", (attribute) => {
		const p = prefixFor()
		expect(scoped(`<title id="t">T</title><g ${attribute}="t"/>`)).toBe(
			`<title id="${p}t">T</title><g ${attribute}="${p}t"/>`,
		)
	})

	it("keeps the accessible names of two files apart", () => {
		const markup =
			'<svg aria-labelledby="title"><title id="title">T</title></svg>'
		expect(scoped(markup, "/icons/a.svg")).not.toBe(
			scoped(markup, "/icons/b.svg"),
		)
	})

	it.each(["begin", "end"])(
		"renames an id that is only referenced by %s",
		(attribute) => {
			const p = prefixFor()
			expect(
				scoped(`<rect id="r"/><set ${attribute}="0.5s; r.click+1s"/>`),
			).toBe(`<rect id="${p}r"/><set ${attribute}="0.5s; ${p}r.click+1s"/>`)
		},
	)

	it("leaves time offsets alone when an id is the same number", () => {
		const markup =
			'<g id="0"/><g id="1"/><g id="-1"/><set begin="1.5s" end="2s; 0.5s;-1.5s;+1.5s"/>'
		expect(scoped(markup)).toBe(markup)
	})

	it("scopes aria-labelledby and aria-describedby tokens for renamed ids", () => {
		const p = prefixFor()
		expect(
			scoped(
				'<g id="g"/><path fill="url(#g)" aria-labelledby="g g2" aria-describedby="g" aria-controls="g" aria-owns="x g"/>',
			),
		).toBe(
			`<g id="${p}g"/><path fill="url(#${p}g)" aria-labelledby="${p}g g2" aria-describedby="${p}g" aria-controls="${p}g" aria-owns="x ${p}g"/>`,
		)
	})

	it("matches aria tokens as whole ids", () => {
		const p = prefixFor()
		expect(
			scoped(
				'<g id="a"/><g id="a.b"/><use href="#a" aria-labelledby="a.b a"/>',
			),
		).toBe(
			`<g id="${p}a"/><g id="${p}a.b"/><use href="#${p}a" aria-labelledby="${p}a.b ${p}a"/>`,
		)
	})

	it("handles single-quoted aria attributes", () => {
		const p = prefixFor()
		expect(
			scoped(`<g id="g"/><path fill="url(#g)" aria-labelledby='g other'/>`),
		).toBe(
			`<g id="${p}g"/><path fill="url(#${p}g)" aria-labelledby='${p}g other'/>`,
		)
	})

	it("scopes each ;-separated begin/end item that starts with the id", () => {
		const p = prefixFor()
		expect(
			scoped(
				'<g id="a"/><path fill="url(#a)" begin="a.click; b.end" end="a.end+1s;b.mouseover"/>',
			),
		).toBe(
			`<g id="${p}a"/><path fill="url(#${p}a)" begin="${p}a.click; b.end" end="${p}a.end+1s;b.mouseover"/>`,
		)
	})

	it("scopes a mouseover event as well as click", () => {
		const p = prefixFor()
		expect(
			scoped(
				'<g id="a"/><path fill="url(#a)" begin="a.mouseover" end="a.mouseout"/>',
			),
		).toBe(
			`<g id="${p}a"/><path fill="url(#${p}a)" begin="${p}a.mouseover" end="${p}a.mouseout"/>`,
		)
	})

	it("does not confuse ids that share a prefix", () => {
		const p = prefixFor()
		const markup =
			'<linearGradient id="a"/><linearGradient id="a1"/><linearGradient id="a-b"/><rect fill="url(#a)"/><rect fill="url(#a1)"/><rect fill="url(#a-b)"/>'
		expect(scoped(markup)).toBe(
			`<linearGradient id="${p}a"/><linearGradient id="${p}a1"/><linearGradient id="${p}a-b"/><rect fill="url(#${p}a)"/><rect fill="url(#${p}a1)"/><rect fill="url(#${p}a-b)"/>`,
		)
	})

	it("keeps a > inside an attribute value from ending the tag", () => {
		const p = prefixFor()
		const markup =
			'<g data-x="1 > 2" id="g"/><path fill="url(#g)" data-y="a=>b"/>'
		expect(scoped(markup)).toBe(
			`<g data-x="1 > 2" id="${p}g"/><path fill="url(#${p}g)" data-y="a=>b"/>`,
		)
	})

	it("scopes #id selectors in style text only in selector position, never colours", () => {
		const p = prefixFor()
		const markup =
			'<style>.x{fill:#abc} #a{fill:#abc} @media (min-width:1px){#a .k{fill:#a0b}} #a:hover{fill:red}</style><linearGradient id="a"/><rect fill="url(#a)"/>'
		expect(scoped(markup)).toBe(
			`<style>.x{fill:#abc} #${p}a{fill:#abc} @media (min-width:1px){#${p}a .k{fill:#a0b}} #${p}a:hover{fill:red}</style><linearGradient id="${p}a"/><rect fill="url(#${p}a)"/>`,
		)
	})

	it("does not rename the abc colour in a style block when it shares a name with an id", () => {
		const p = prefixFor()
		const markup =
			'<style>.x{fill:#abc}</style><linearGradient id="abc"/><rect fill="url(#abc)"/>'
		expect(scoped(markup)).toBe(
			`<style>.x{fill:#abc}</style><linearGradient id="${p}abc"/><rect fill="url(#${p}abc)"/>`,
		)
	})

	it("scopes style text wrapped in CDATA", () => {
		const p = prefixFor()
		const markup =
			'<style><![CDATA[ #a{fill:red} ]]></style><linearGradient id="a"/><rect fill="url(#a)"/>'
		expect(scoped(markup)).toBe(
			`<style><![CDATA[ #${p}a{fill:red} ]]></style><linearGradient id="${p}a"/><rect fill="url(#${p}a)"/>`,
		)
	})

	it("leaves comments and CDATA untouched", () => {
		const p = prefixFor()
		const markup =
			'<!-- <g id="g" fill="url(#g)"/> --><linearGradient id="g"/><rect fill="url(#g)"/><![CDATA[ <g id="g"/> ]]>'
		expect(scoped(markup)).toBe(
			`<!-- <g id="g" fill="url(#g)"/> --><linearGradient id="${p}g"/><rect fill="url(#${p}g)"/><![CDATA[ <g id="g"/> ]]>`,
		)
	})

	it("handles ids containing regex specials and dollar signs", () => {
		const p = prefixFor()
		const markup = '<linearGradient id="a.b$$+c"/><rect fill="url(#a.b$$+c)"/>'
		expect(scoped(markup)).toBe(
			`<linearGradient id="${p}a.b$$+c"/><rect fill="url(#${p}a.b$$+c)"/>`,
		)
	})

	it("replaces every occurrence of an id", () => {
		const p = prefixFor()
		const markup =
			'<linearGradient id="g"/><rect fill="url(#g)"/><rect stroke="url(#g)"/><use href="#g"/>'
		expect(scoped(markup)).toBe(
			`<linearGradient id="${p}g"/><rect fill="url(#${p}g)"/><rect stroke="url(#${p}g)"/><use href="#${p}g"/>`,
		)
	})
})
