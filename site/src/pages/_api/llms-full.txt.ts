import docs from "virtual:docs"
import { docMarkdown } from "../../docs/text.ts"

export const GET = async (): Promise<Response> =>
	new Response(docs.map(docMarkdown).join("\n"))

export const getConfig = async (): Promise<{ render: "static" }> => ({
	render: "static",
})
