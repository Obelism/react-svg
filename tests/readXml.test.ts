import { describe, expect, it } from "vitest"

import { readXml } from "../src/cli/readXml"

const SVG_NS = "http://www.w3.org/2000/svg"

describe("readXml", () => {
	it("reads elements, attributes and the root", () => {
		const result = readXml(
			'<svg xmlns="http://www.w3.org/2000/svg" width="24"><g fill="red"><path d="M0 0"/></g></svg>',
		)

		expect(result.ok).toBe(true)
		if (!result.ok) return
		expect(result.document.root.name).toBe("svg")
		expect(result.document.root.attributes.xmlns).toBe(SVG_NS)
		expect(result.document.root.attributes.width).toBe("24")
		expect(result.document.elements.map((element) => element.name)).toEqual([
			"svg",
			"g",
			"path",
		])
	})

	it("accepts a BOM, an XML declaration, comments, PIs and a doctype without a subset", () => {
		const source = `\uFEFF<?xml version="1.0" encoding="UTF-8"?>
<!-- a comment -->
<?some-pi data?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<svg xmlns="${SVG_NS}" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="#a"/></svg>
`
		const result = readXml(source)
		expect(result.ok).toBe(true)
	})

	it.each([
		["an unclosed path", '<svg xmlns="x"><path></svg>'],
		["a mismatched closing tag", '<svg xmlns="x"><g></path></svg>'],
		["an extra closing tag", '<svg xmlns="x"></g></svg>'],
		["unbalanced tags", '<svg xmlns="x"><g></svg>'],
		["text outside the root", `<svg xmlns="${SVG_NS}"/>trailing`],
		["a second root", `<svg xmlns="${SVG_NS}"/><svg xmlns="${SVG_NS}"/>`],
		[
			"an XML declaration not at the start",
			`<svg xmlns="${SVG_NS}"/><?xml version="1.0"?>`,
		],
		["a duplicate attribute", `<svg xmlns="${SVG_NS}" width="1" width="2"/>`],
		["an unquoted attribute", `<svg xmlns="${SVG_NS}" width=1/>`],
		["a valueless attribute", `<svg xmlns="${SVG_NS}" width/>`],
		[
			"attributes without whitespace between them",
			`<svg xmlns="${SVG_NS}"width="1"/>`,
		],
		["< in an attribute value", `<svg xmlns="${SVG_NS}" width="1<2"/>`],
		[
			"a bare & in an attribute value",
			`<svg xmlns="${SVG_NS}" title="a & b"/>`,
		],
		["a bare & in text", `<svg xmlns="${SVG_NS}"><title>a & b</title></svg>`],
		["]]> in text", `<svg xmlns="${SVG_NS}"><title>a]]>b</title></svg>`],
		["-- within a comment", `<svg xmlns="${SVG_NS}"><!-- a -- b --></svg>`],
		[
			"an undeclared namespace prefix on an element",
			`<svg xmlns="${SVG_NS}"><xlink:g/></svg>`,
		],
		[
			"an undeclared namespace prefix on an attribute",
			`<svg xmlns="${SVG_NS}"><use xlink:href="#a"/></svg>`,
		],
		[
			"one attribute through two prefixes",
			`<svg xmlns="${SVG_NS}" xmlns:a="u" xmlns:b="u" a:x="1" b:x="2"/>`,
		],
		["an empty prefix declaration", `<svg xmlns="${SVG_NS}" xmlns:a=""/>`],
		["an invalid entity", `<svg xmlns="${SVG_NS}"><title>&nbsp;</title></svg>`],
		[
			"a numeric reference to a zero character",
			`<svg xmlns="${SVG_NS}"><title>&#0;</title></svg>`,
		],
		[
			"an overlong numeric reference",
			`<svg xmlns="${SVG_NS}"><title>&#x110000;</title></svg>`,
		],
		[
			"a doctype with an internal subset",
			`<!DOCTYPE svg [<!ENTITY x "<style/>">]><svg xmlns="${SVG_NS}"/>`,
		],
		[
			"a doctype subset containing a > in a quoted string",
			`<!DOCTYPE svg SYSTEM "a>b" [<!ENTITY x "<style/>">]><svg xmlns="${SVG_NS}"/>`,
		],
		[
			"a non-UTF-8 declared encoding",
			`<?xml version="1.0" encoding="ISO-8859-1"?><svg xmlns="${SVG_NS}"/>`,
		],
		["an unclosed comment", `<svg xmlns="${SVG_NS}"><!-- open </svg>`],
		["an unclosed CDATA", `<svg xmlns="${SVG_NS}"><![CDATA[ open </svg>`],
		["a closing tag with attributes", `<svg xmlns="${SVG_NS}"><g></g x></svg>`],
		["a stray < in text", `<svg xmlns="${SVG_NS}"><title>a < b</title></svg>`],
		["an unclosed tag", `<svg xmlns="${SVG_NS}"`],
		["empty input", ""],
		["only whitespace and comments", "<!-- x -->  "],
	])("rejects %s", (_label, source) => {
		expect(readXml(source).ok).toBe(false)
	})

	it("ignores doctype text in comments and CDATA", () => {
		expect(
			readXml(
				`<!-- <!DOCTYPE svg [<!ENTITY x "y">]> --><svg xmlns="${SVG_NS}"><![CDATA[<!DOCTYPE svg [<!ENTITY x "y">]>]]></svg>`,
			).ok,
		).toBe(true)
	})

	it("accepts the predefined entities and numeric references", () => {
		expect(
			readXml(
				`<svg xmlns="${SVG_NS}" title="&amp;&lt;&gt;&quot;&apos;&#65;&#x42;&#10;">&amp;&#x43;</svg>`,
			).ok,
		).toBe(true)
	})

	it("tracks namespace declarations per element scope", () => {
		expect(
			readXml(
				`<svg xmlns="${SVG_NS}"><g xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="#a"/></g><use xlink:href="#b"/></svg>`,
			).ok,
		).toBe(false)

		expect(
			readXml(
				`<svg xmlns="${SVG_NS}" xmlns:xlink="http://www.w3.org/1999/xlink"><use xml:space="preserve" xlink:href="#a"/></svg>`,
			).ok,
		).toBe(true)
	})

	it("allows prefixed element names whose prefix is declared", () => {
		expect(
			readXml(
				`<svg xmlns="${SVG_NS}" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"><sodipodi:namedview/></svg>`,
			).ok,
		).toBe(true)
	})

	it("returns the raw markup positions to insert an attribute into the root", () => {
		const source = `\uFEFF<?xml version="1.0"?><svg xmlns="${SVG_NS}" width="1"/>`
		const result = readXml(source)
		expect(result.ok).toBe(true)
		if (!result.ok) return
		expect(source.slice(0, result.document.root.nameEnd)).toBe(
			`\uFEFF<?xml version="1.0"?><svg`,
		)
	})
})
