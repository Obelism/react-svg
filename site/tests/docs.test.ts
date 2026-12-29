import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { loadDocs, parseDoc } from "../src/docs/load.ts"
import { renderMarkdown } from "../src/docs/markdown.ts"
import { slugify } from "../src/docs/slugify.ts"
import { createHighlighter } from "../src/highlight.ts"
import { docPath } from "../src/site.ts"

const shiki = await createHighlighter()
const docs = await loadDocs(
	fileURLToPath(new URL("../content/docs", import.meta.url)),
)
const pages = docs.map((doc) => ({
	...doc,
	...renderMarkdown(doc.body, shiki),
}))

const source = (fields: string): string => `---\n${fields}\n---\n\nText.\n`

describe("frontmatter", () => {
	it("reads the fields, colons and quotes included", () => {
		expect(
			parseDoc(
				"a",
				source('title: A\nseoTitle: A: b\ndescription: "C: d"\norder: 2'),
			),
		).toEqual({
			slug: "a",
			title: "A",
			seoTitle: "A: b",
			description: "C: d",
			order: 2,
			body: "Text.",
		})
	})

	it("fails on a missing field and on an order that is no number", () => {
		expect(() => parseDoc("a", source("title: A"))).toThrow("no seoTitle")
		expect(() =>
			parseDoc("a", source("title: A\nseoTitle: B\ndescription: C\norder: x")),
		).toThrow("order")
	})

	it("gives every page its own place", () => {
		expect(new Set(docs.map((doc) => doc.order)).size).toBe(docs.length)
	})
})

describe("headings", () => {
	it("slugs text", () => {
		expect(slugify("Render with next/image")).toBe("render-with-nextimage")
	})

	it("never gives two headings the same id", () => {
		const { headings } = renderMarkdown("## Use\n\n## Use\n\n## Content", shiki)
		expect(headings.map((heading) => heading.id)).toEqual([
			"use",
			"use-1",
			"content-1",
		])
	})
})

describe("internal links", () => {
	const ids = new Map(
		pages.map((page) => [
			docPath(page.slug),
			new Set([...page.html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id)),
		]),
	)

	it.each(pages)("$slug only links to what exists", (page) => {
		const links = [...page.html.matchAll(/href="([/#][^"]*)"/g)]
		for (const [, href] of links) {
			const [path, anchor] = href.split("#")
			const target = ids.get(path || docPath(page.slug))
			expect(target, href).toBeDefined()
			if (anchor) {
				expect(target?.has(anchor), href).toBe(true)
			}
		}
	})
})
