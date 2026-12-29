import docs from "virtual:docs"
import { docPath, ORIGIN } from "../../site.ts"

export const GET = async (): Promise<Response> =>
	new Response(
		`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["/", ...docs.map((doc) => docPath(doc.slug))]
	.map((path) => `<url><loc>${ORIGIN}${path}</loc></url>`)
	.join("\n")}
</urlset>
`,
		{ headers: { "Content-Type": "application/xml" } },
	)

export const getConfig = async (): Promise<{ render: "static" }> => ({
	render: "static",
})
