import { describe, expect, it } from "vitest"

import { planDirectSvg } from "../src/cli/planDirectSvg"

const NS = 'xmlns="http://www.w3.org/2000/svg"'
const svg = (body: string, rootAttrs = "") =>
	`<svg ${NS}${rootAttrs ? ` ${rootAttrs}` : ""}>${body}</svg>`

const parses = (source: string): boolean => {
	const doc = new DOMParser().parseFromString(source, "image/svg+xml")
	return doc.getElementsByTagName("parsererror").length === 0
}

describe("planDirectSvg", () => {
	it("uses an existing valid root id and leaves the file alone", () => {
		const source = svg("<path />", 'id="arrow" viewBox="0 0 24 24"')
		expect(planDirectSvg(source)).toEqual({
			ok: true,
			id: "arrow",
			rewritten: null,
		})
	})

	it('inserts id="icon" right after <svg when the root has none', () => {
		const source = svg("<path />", 'viewBox="0 0 24 24"')
		expect(planDirectSvg(source)).toEqual({
			ok: true,
			id: "icon",
			rewritten: `<svg id="icon" ${NS} viewBox="0 0 24 24"><path /></svg>`,
		})
	})

	it("inserts after the root tag, not after a doctype or comment", () => {
		const source = `<?xml version="1.0"?>\n<!-- c -->\n<svg\n\t${NS}\n\tviewBox="0 0 1 1"\n/>`
		expect(planDirectSvg(source)).toEqual({
			ok: true,
			id: "icon",
			rewritten: `<?xml version="1.0"?>\n<!-- c -->\n<svg id="icon"\n\t${NS}\n\tviewBox="0 0 1 1"\n/>`,
		})
	})

	it("keeps every other byte: BOM, CRLF and odd formatting", () => {
		const source = `\uFEFF<svg\r\n  ${NS}\r\n  width="1"\r\n>\r\n<path/>\r\n</svg>\r\n`
		const plan = planDirectSvg(source)
		expect(plan.ok).toBe(true)
		if (!plan.ok) return
		expect(plan.rewritten).toBe(
			`\uFEFF<svg id="icon"\r\n  ${NS}\r\n  width="1"\r\n>\r\n<path/>\r\n</svg>\r\n`,
		)
	})

	it("picks icon, icon-1, … when another element already uses the id", () => {
		const source = svg('<g id="icon"/><g id="icon-1"/>')
		expect(planDirectSvg(source)).toEqual({
			ok: true,
			id: "icon-2",
			rewritten: `<svg id="icon-2" ${NS}><g id="icon"/><g id="icon-1"/></svg>`,
		})
	})

	it.each([
		["a switched default namespace", svg('<g xmlns=""><path/></g>')],
		[
			"a gradient after a closing tag",
			svg(
				'<path/><linearGradient id="a"><stop/></linearGradient><rect fill="url(#a)"/>',
			),
		],
		[
			"a gradient nested deep",
			svg(
				`<g>${"<g>".repeat(20)}<rect fill="url(#a)"/>${"</g>".repeat(20)}</g>`,
			),
		],
		[
			"a gradient as the last element",
			svg('<path/><g><linearGradient id="a"/></g><rect fill="url(#a)"/>'),
		],
		["a root filter with url(", `<svg ${NS} filter="url(#f)"><path/></svg>`],
		[
			"a root style with url(",
			`<svg ${NS} style="filter:url(#f)"><path/></svg>`,
		],
		["a url( after character references", svg('<rect fill="u&#114;l(#a)"/>')],
		["a url( after a CSS comment", svg('<rect style="fill: u/**/rl(#a)"/>')],
		[
			"a url( after a backslash escape",
			svg('<rect style="fill: u\\72l(#a)"/>'),
		],
		["a masks", svg('<g mask="url(#m)"/>')],
		["clip paths", svg('<g clip-path="url(#c)"/>')],
		["a <style> element", svg("<style>.a { fill: red }</style>")],
		["a <style> as the last element", svg("<path/><style>.a{}</style>")],
		[
			"a prefixed <style>",
			`<svg ${NS} xmlns:s="http://www.w3.org/2000/svg"><s:style>.a {}</s:style></svg>`,
		],
		["an animate", svg('<animate attributeName="x" />')],
		["an animateTransform", svg('<animateTransform type="rotate" />')],
		["an animateMotion", svg('<animateMotion path="M0 0" />')],
		["a set", svg('<set attributeName="x" to="1" />')],
		["a discard", svg('<discard begin="0s" />')],
		["an mpath", svg('<animateMotion><mpath href="#a"/></animateMotion>')],
		["a script", svg("<script>alert(1)</script>")],
		["a foreignObject", svg("<foreignObject />")],
		["an image", svg('<image href="a.png" />')],
		["a use pointing at another file", svg('<use href="/a.svg#x" />')],
		[
			"an xlink:href pointing at another file",
			`<svg ${NS} xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="/a.svg#x" /></svg>`,
		],
		["an href with leading whitespace", svg('<use href=" /a.svg#x" />')],
	])("refuses %s, wherever it sits", (_label, source) => {
		expect(parses(source), "fixture itself must be valid XML").toBe(true)
		expect(planDirectSvg(source).ok).toBe(false)
	})

	it("refuses a file without xmlns", () => {
		const result = planDirectSvg("<svg><path /></svg>")
		expect(result).toEqual({ ok: false, reason: "has no xmlns" })
	})

	it("refuses a root that is not svg in the svg namespace", () => {
		expect(
			planDirectSvg('<svg xmlns="http://example.com"><path/></svg>').ok,
		).toBe(false)
		expect(planDirectSvg('<g xmlns="http://www.w3.org/2000/svg"/>').ok).toBe(
			false,
		)
	})

	it("refuses an unusable root id", () => {
		for (const rootAttrs of [
			'id="my icon"',
			'id="1a"',
			'id=""',
			'id="a:b"',
			'id="icon?"',
		]) {
			const source = svg("<path />", rootAttrs)
			expect(parses(source), source).toBe(true)
			expect(planDirectSvg(source).ok, source).toBe(false)
		}
	})

	it("refuses when the existing root id is also used by another element", () => {
		expect(planDirectSvg(svg('<g id="logo"/>', 'id="logo"')).ok).toBe(false)
	})

	it("refuses comments, CDATA, processing instructions and text as markup", () => {
		const source = `<!-- <!DOCTYPE svg [<!ENTITY x "y">]> --><svg ${NS}><!-- <style url(#x) --><title>url(#y)</title><![CDATA[<image href="x"/>]]><path /></svg>`
		expect(parses(source)).toBe(true)
		expect(planDirectSvg(source)).toEqual({
			ok: true,
			id: "icon",
			rewritten: `${source.slice(0, source.indexOf("<svg") + 4)} id="icon"${source.slice(source.indexOf("<svg") + 4)}`,
		})
	})

	it("accepts an href that points inside the same file", () => {
		expect(planDirectSvg(svg('<use href="#a"/>')).ok).toBe(true)
		expect(
			planDirectSvg(
				`<svg ${NS} xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="#b" /></svg>`,
			).ok,
		).toBe(true)
	})

	it("treats a fully-qualified or protocol-relative href as another file", () => {
		expect(
			planDirectSvg(svg('<use href="https://cdn.test/a.svg#x" />')).ok,
		).toBe(false)
		expect(planDirectSvg(svg('<use href="//cdn.test/a.svg#x" />')).ok).toBe(
			false,
		)
	})

	it("refuses the listed malformed inputs", () => {
		for (const source of [
			`<svg ${NS}><title>&nbsp;</title></svg>`,
			`<svg ${NS}><title>a & b</title></svg>`,
			svg("<path"),
			`<svg ${NS} width="1" width="2"/>`,
			`<!DOCTYPE svg SYSTEM "a>b" [<!ENTITY x "<style/>">]><svg ${NS}/>`,
			`<svg ${NS}><use xlink:href="#a"/></svg>`,
		]) {
			expect(planDirectSvg(source).ok, source).toBe(false)
		}
	})

	it("accepts a DOCTYPE string inside a comment and inside CDATA", () => {
		const source = `<!-- <!DOCTYPE svg [<!ENTITY x "y">]> --><svg ${NS}><![CDATA[<!DOCTYPE svg [<!ENTITY x "y">]>]]></svg>`
		expect(parses(source)).toBe(true)
		expect(planDirectSvg(source).ok).toBe(true)
	})

	it("accepts typical Illustrator, Figma, Inkscape and SVGO exports", () => {
		const figma = `<?xml version="1.0" encoding="UTF-8"?><svg width="24" height="24" viewBox="0 0 24 24" fill="none" ${NS}><g id="icon" clip-path="url(#clip0)"><path d="M0 0H24V24H0V0Z" fill="white"/></g><defs><clipPath id="clip0"><rect width="24" height="24" fill="white"/></clipPath></defs></svg>`
		const illustrator = `<?xml version="1.0" encoding="utf-8"?><!-- Generator: Adobe Illustrator 27.0.0, SVG Export Plug-In . SVG Version: 6.00 Build 0)  --><svg version="1.1" id="Layer_1" ${NS} xmlns:xlink="http://www.w3.org/1999/xlink" x="0px" y="0px" viewBox="0 0 24 24" style="enable-background:new 0 0 24 24;" xml:space="preserve"><style type="text/css">.st0{fill:#FF0000;}</style><path class="st0" d="M0,0h24v24h-24V0z"/></svg>`
		const inkscape = `<?xml version="1.0" encoding="UTF-8" standalone="no"?><svg xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" version="1.1" id="svg1" inkscape:version="1.3"><sodipodi:namedview id="namedview1" pagecolor="#ffffff" inkscape:document-units="px"/><g inkscape:label="Layer 1" inkscape:groupmode="layer" id="layer1"><path id="path1" d="M0 0h24v24H0z"/></g></svg>`
		const svgo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>`

		// Figma has clip-path url, Illustrator has a <style>: declined. Inkscape
		// (sodipodi/inkscape namespaces) and SVGO are safe.
		for (const [label, source] of [
			["figma", figma],
			["illustrator", illustrator],
			["inkscape", inkscape],
			["svgo", svgo],
		] as const) {
			expect(parses(source), label).toBe(true)
		}
		expect(planDirectSvg(figma).ok).toBe(false)
		expect(planDirectSvg(illustrator).ok).toBe(false)

		for (const [label, source] of [
			["inkscape", inkscape],
			["svgo", svgo],
		] as const) {
			const plan = planDirectSvg(source)
			expect(plan.ok, label).toBe(true)
			if (!plan.ok || plan.rewritten === null) continue
			expect(parses(plan.rewritten), label).toBe(true)
			expect(plan.rewritten.replace(' id="icon"', ""), label).toBe(source)
		}
	})

	it("rewrites only files that parse cleanly, keeping the original bytes otherwise", () => {
		const source = `<svg ${NS}><path d="M0 0"/></svg>`
		const plan = planDirectSvg(source)
		expect(plan.ok).toBe(true)
		if (!plan.ok) return
		expect(plan.rewritten).toBeDefined()
		if (plan.rewritten === null) return
		expect(parses(plan.rewritten)).toBe(true)
		expect(plan.rewritten.replace(' id="icon"', "")).toBe(source)
	})
})

describe("declined equals what the XML parser rejects", () => {
	const cases: [string, string][] = [
		["unclosed", `<svg ${NS}><path></svg>`],
		["mismatched", `<svg ${NS}><g></path></svg>`],
		["duplicate attribute", `<svg ${NS} width="1" width="2"/>`],
		["bare ampersand", `<svg ${NS}><title>a & b</title></svg>`],
		["nbsp entity", `<svg ${NS}><title>&nbsp;</title></svg>`],
		["undeclared prefix", `<svg ${NS}><xlink:use/></svg>`],
		["lt in attribute", `<svg ${NS} title="a<b"/>`],
		["]]> in text", `<svg ${NS}><title>]]></title></svg>`],
		["-- in comment", `<svg ${NS}><!-- -- --></svg>`],
		["two roots", `<svg ${NS}/><svg ${NS}/>`],
		["trailing text", `<svg ${NS}/> x`],
	]

	it.each(cases)("%s: invalid in DOMParser and declined", (_label, source) => {
		expect(parses(source)).toBe(false)
		expect(planDirectSvg(source).ok).toBe(false)
	})

	it("accepts characters outside the basic plane", () => {
		const source = svg(
			'<title>😀</title><path data-a="🎉" />',
			'id="arrow" viewBox="0 0 24 24"',
		)

		expect(planDirectSvg(source)).toMatchObject({ ok: true, id: "arrow" })
	})

	it.each([
		["a lone high surrogate", "\uD800"],
		["a lone low surrogate", "\uDC00"],
		["a reversed pair", "\uDC00\uD800"],
	])("declines %s in text and attribute values", (_label, chars) => {
		for (const body of [`<title>${chars}</title>`, `<g data-a="${chars}" />`]) {
			expect(planDirectSvg(svg(body, 'id="arrow"')).ok).toBe(false)
		}
	})
})
