import { describe, expect, it } from "vitest"

import { planDirectSvg } from "../src/cli/planDirectSvg"

describe("planDirectSvg", () => {
	it("uses an existing valid root id and leaves the file alone", () => {
		const source = '<svg id="arrow" viewBox="0 0 24 24"><path /></svg>'
		expect(planDirectSvg(source)).toEqual({
			ok: true,
			id: "arrow",
			source: null,
		})
	})

	it('inserts id="icon" right after <svg when the root has none', () => {
		const source = '<svg viewBox="0 0 24 24"><path /></svg>'
		expect(planDirectSvg(source)).toEqual({
			ok: true,
			id: "icon",
			source: '<svg id="icon" viewBox="0 0 24 24"><path /></svg>',
		})
	})

	it("inserts after the root tag, not after a doctype or comment", () => {
		const source =
			'<?xml version="1.0"?>\n<!-- c -->\n<svg\n\tviewBox="0 0 1 1"\n/>'
		expect(planDirectSvg(source)).toEqual({
			ok: true,
			id: "icon",
			source:
				'<?xml version="1.0"?>\n<!-- c -->\n<svg id="icon"\n\tviewBox="0 0 1 1"\n/>',
		})
	})

	it("keeps every other byte: BOM, CRLF and odd formatting", () => {
		const source = '\uFEFF<svg\r\n  width="1"\r\n>\r\n<path/>\r\n</svg>\r\n'
		const plan = planDirectSvg(source)
		expect(plan.ok).toBe(true)
		if (!plan.ok) return
		expect(plan.source).toBe(
			'\uFEFF<svg id="icon"\r\n  width="1"\r\n>\r\n<path/>\r\n</svg>\r\n',
		)
	})

	it("picks icon, icon-1, … when another element already uses the id", () => {
		const source = '<svg viewBox="0 0 1 1"><g id="icon"/><g id="icon-1"/></svg>'
		expect(planDirectSvg(source)).toEqual({
			ok: true,
			id: "icon-2",
			source:
				'<svg id="icon-2" viewBox="0 0 1 1"><g id="icon"/><g id="icon-1"/></svg>',
		})
	})

	it.each([
		["gradients", '<svg><rect fill="url(#a)"/></svg>'],
		["masks", '<svg><g mask="url(#m)"/></svg>'],
		["clip paths", '<svg><g clip-path="url(#c)"/></svg>'],
		["filters", '<svg><g filter="url(#f)"/></svg>'],
		["a style attribute", '<svg><g style="fill: url(#a)"/></svg>'],
		["a <style> element", "<svg><style>.a { fill: red }</style></svg>"],
		["a prefixed <style>", "<svg><svg:style>.a {}</svg:style></svg>"],
		["an animate", '<svg><animate attributeName="x" /></svg>'],
		["an animateTransform", '<svg><animateTransform type="rotate" /></svg>'],
		["an animateMotion", '<svg><animateMotion path="M0 0" /></svg>'],
		["a set", '<svg><set attributeName="x" to="1" /></svg>'],
		["a script", "<svg><script>alert(1)</script></svg>"],
		["a foreignObject", "<svg><foreignObject /></svg>"],
		["an image", '<svg><image href="a.png" /></svg>'],
		["a use pointing at another file", '<svg><use href="/a.svg#x" /></svg>'],
		[
			"an xlink:href pointing at another file",
			'<svg><use xlink:href="/a.svg#x" /></svg>',
		],
		[
			"a prefixed href pointing at another file",
			'<svg><use svg:href="/a.svg#x" /></svg>',
		],
		[
			"a doctype with an internal subset",
			'<!DOCTYPE svg [ <!ENTITY a "b"> ]><svg/>',
		],
	])("refuses a file with %s", (_label, source) => {
		expect(planDirectSvg(source).ok).toBe(false)
	})

	it("ignores tags, attributes and url( in comments, CDATA and text", () => {
		const source =
			'<svg><!-- <style url(#x) --><title>url(#y)</title><text><style> url(#z)</text><![CDATA[<image href="x"/>]]><path /></svg>'

		expect(planDirectSvg(source)).toEqual({
			ok: true,
			id: "icon",
			source: `<svg id="icon"${source.slice("<svg".length)}`,
		})
	})

	it("accepts an href that points inside the same file", () => {
		expect(
			planDirectSvg('<svg><use href="#a" xlink:href="#b" /></svg>').ok,
		).toBe(true)
	})

	it("treats a fully-qualified or protocol-relative href as another file", () => {
		expect(
			planDirectSvg('<svg><use href="https://cdn.test/a.svg#x" /></svg>').ok,
		).toBe(false)
		expect(
			planDirectSvg('<svg><use href="//cdn.test/a.svg#x" /></svg>').ok,
		).toBe(false)
	})

	it("does not count a comment's id when picking the id", () => {
		const source = '<svg><!-- <g id="icon"/> --><g /></svg>'
		expect(planDirectSvg(source)).toMatchObject({ ok: true, id: "icon" })
	})

	it("refuses a file with no svg root", () => {
		expect(planDirectSvg("<html/>").ok).toBe(false)
	})
})
