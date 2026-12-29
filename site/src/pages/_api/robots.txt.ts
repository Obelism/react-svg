import { ORIGIN } from "../../site.ts"

// Crawling stays allowed: a crawler has to read a page to see its `noindex`
export const GET = async (): Promise<Response> =>
	new Response(`User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`)

export const getConfig = async (): Promise<{ render: "static" }> => ({
	render: "static",
})
