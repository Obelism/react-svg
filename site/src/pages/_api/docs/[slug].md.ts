import docs from "virtual:docs"
import type { ApiContext } from "waku/router"
import { docMarkdown } from "../../../docs/text.ts"

export const GET = async (
	_: Request,
	{ params }: ApiContext<"/docs/[slug].md">,
): Promise<Response> => {
	const doc = docs.find((each) => each.slug === params.slug)
	return doc
		? new Response(docMarkdown(doc), {
				headers: { "Content-Type": "text/markdown; charset=utf-8" },
			})
		: new Response("Not found", { status: 404 })
}

export const getConfig = async (): Promise<{
	render: "static"
	staticPaths: string[]
}> => ({
	render: "static",
	staticPaths: docs.map((doc) => doc.slug),
})
