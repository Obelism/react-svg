import { describe, expect, it } from "vitest"
import worker from "../src/index.ts"

const HOST = "https://www.obelism.studio"
const DOCS = `${HOST}/docs/react-svg`

const SLUGS = [
	"api",
	"direct-references",
	"generate",
	"getting-started",
	"migrating-to-v3",
	"nextjs",
	"render-types",
	"security",
	"sprites",
	"styling",
	"svgr",
	"waku",
]

const get = (path: string, method = "GET"): Response =>
	worker.fetch(new Request(`https://svg.obelism.studio${path}`, { method }))

const location = (path: string): string | null =>
	get(path).headers.get("Location")

describe("redirects", () => {
	it.each(SLUGS)("sends the %s page and its twin", (slug) => {
		expect(location(`/docs/${slug}`)).toBe(`${DOCS}/${slug}`)
		expect(location(`/docs/${slug}/`)).toBe(`${DOCS}/${slug}`)
		expect(location(`/docs/${slug}.md`)).toBe(`${DOCS}/${slug}.md`)
	})

	it.each([
		["/", `${HOST}/open-source/react-svg`],
		["/docs", DOCS],
		["/docs/", DOCS],
		["/llms.txt", `${DOCS}/llms.txt`],
		["/llms-full.txt", `${DOCS}/llms-full.txt`],
		["/?a=1&b=%2F", `${HOST}/open-source/react-svg?a=1&b=%2F`],
		["/docs/api/?ref=x", `${DOCS}/api?ref=x`],
	])("sends %s", (path, to) => {
		expect(location(path)).toBe(to)
	})

	it.each(["GET", "HEAD"])(
		"is permanent and briefly cached for %s",
		(method) => {
			const response = get("/docs", method)
			expect(response.status).toBe(301)
			expect(response.headers.get("Cache-Control")).toBe("public, max-age=300")
		},
	)

	it.each([
		"/docs//evil.com",
		"/docs/%2f%2fevil.com",
		"/docs/\\\\evil.com",
		"/docs/../..//evil.com",
		"/docs/%2e%2e/%2e%2e/evil.com",
		"/docs?next=//evil.com",
		"//evil.com",
		"/\\evil.com",
		"//docs/api",
	])("never leaves the host for %s", (path) => {
		const to = location(path)
		expect(to === null || new URL(to).origin === HOST).toBe(true)
	})
})

describe("everything else", () => {
	it.each([
		"/docsx",
		"/sitemap.xml",
		"/favicon.ico",
		"/constructor",
		"//evil.com",
		"/docs/../evil.com",
	])("does not find %s", (path) => {
		expect(get(path).status).toBe(404)
	})

	it("lets crawlers in", async () => {
		const response = get("/robots.txt")
		expect(response.status).toBe(200)
		expect(await response.text()).toBe("User-agent: *\nAllow: /\n")
	})

	it("refuses other methods", () => {
		const response = get("/docs", "POST")
		expect(response.status).toBe(405)
		expect(response.headers.get("Allow")).toBe("GET, HEAD")
	})
})
