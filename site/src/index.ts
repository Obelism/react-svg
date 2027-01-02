const TARGET = "https://www.obelism.studio"
const DOCS = `${TARGET}/docs/react-svg`

const PAGES: Record<string, string> = {
	"/": `${TARGET}/open-source/react-svg`,
	"/llms.txt": `${DOCS}/llms.txt`,
	"/llms-full.txt": `${DOCS}/llms-full.txt`,
}

const destination = (path: string): string | undefined => {
	if (path === "/docs" || path.startsWith("/docs/")) {
		// No empty segments: drops trailing and double slashes
		const rest = path.slice("/docs".length).split("/").filter(Boolean)
		return [DOCS, ...rest].join("/")
	}
	return Object.hasOwn(PAGES, path) ? PAGES[path] : undefined
}

const handle = (request: Request): Response => {
	if (request.method !== "GET" && request.method !== "HEAD") {
		return new Response("Method not allowed\n", {
			status: 405,
			headers: { Allow: "GET, HEAD" },
		})
	}
	const { pathname, search } = new URL(request.url)
	// Crawlers have to be let in to see the redirects
	if (pathname === "/robots.txt") {
		return new Response("User-agent: *\nAllow: /\n")
	}
	const to = destination(pathname)
	if (!to) {
		return new Response("Not found\n", { status: 404 })
	}
	return new Response(null, {
		status: 301,
		headers: {
			Location: to + search,
			"Cache-Control": "public, max-age=300",
		},
	})
}

export default { fetch: handle }
