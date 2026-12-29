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

	it("leaves markup without ids untouched", () => {
		const markup = '<path d="M0 0h1v1H0z" fill="#ff0000"/>'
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
				'<linearGradient id="g"/><rect fill="url(\'#g\')"/><rect fill="url(&quot;#g&quot;)"/>',
			),
		).toBe(
			`<linearGradient id="${p}g"/><rect fill="url('#${p}g')"/><rect fill="url(&quot;#${p}g&quot;)"/>`,
		)
	})

	it("handles href and xlink:href references", () => {
		const p = prefixFor()
		expect(
			scoped('<linearGradient id="g"/><use href="#g"/><use xlink:href="#g"/>'),
		).toBe(
			`<linearGradient id="${p}g"/><use href="#${p}g"/><use xlink:href="#${p}g"/>`,
		)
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
			scoped(`<linearGradient id='g'/><rect data-id="g" fill="url(#g)"/>`),
		).toBe(`<linearGradient id='${p}g'/><rect data-id="g" fill="url(#${p}g)"/>`)
	})

	it("scopes aria-labelledby and aria-describedby tokens", () => {
		const p = prefixFor()
		expect(
			scoped(
				'<title id="t">T</title><desc id="d">D</desc><path aria-labelledby="t d" aria-describedby="d" href="#t"/>',
			),
		).toBe(
			`<title id="${p}t">T</title><desc id="${p}d">D</desc><path aria-labelledby="${p}t ${p}d" aria-describedby="${p}d" href="#${p}t"/>`,
		)
	})

	it("scopes SMIL begin and end x.event references", () => {
		const p = prefixFor()
		expect(
			scoped(
				'<rect id="r"/><animate begin="r.click" end="r.end+1s" href="#r"/>',
			),
		).toBe(
			`<rect id="${p}r"/><animate begin="${p}r.click" end="${p}r.end+1s" href="#${p}r"/>`,
		)
	})

	it("scopes #x selectors inside <style>, not hex colours", () => {
		const p = prefixFor()
		const markup =
			'<style>.a{fill:#ff0000;stroke:#abc} #g{fill:#0f0} #h .k{stroke:url(#g)}</style><linearGradient id="g"/><linearGradient id="h"/><rect fill="url(#g)" stroke="url(#h)"/>'
		expect(scoped(markup)).toBe(
			`<style>.a{fill:#ff0000;stroke:#abc} #${p}g{fill:#0f0} #${p}h .k{stroke:url(#${p}g)}</style><linearGradient id="${p}g"/><linearGradient id="${p}h"/><rect fill="url(#${p}g)" stroke="url(#${p}h)"/>`,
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

	it("escapes regex specials in ids", () => {
		const p = prefixFor()
		const markup = '<linearGradient id="a.b+c"/><rect fill="url(#a.b+c)"/>'
		expect(scoped(markup)).toBe(
			`<linearGradient id="${p}a.b+c"/><rect fill="url(#${p}a.b+c)"/>`,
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

	it("is idempotent on its own output", () => {
		const once = scoped('<linearGradient id="g"/><rect fill="url(#g)"/>')
		expect(scoped(once)).toBe(once)
	})
})
