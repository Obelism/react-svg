import { ORIGIN } from "../../site.ts"

export const GET = async (): Promise<Response> =>
	new Response(
		`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${ORIGIN}/</loc></url>
</urlset>
`,
		{ headers: { "Content-Type": "application/xml" } },
	)

export const getConfig = async (): Promise<{ render: "static" }> => ({
	render: "static",
})
