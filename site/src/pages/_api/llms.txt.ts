import docs from "virtual:docs"
import {
	DESCRIPTION,
	docPath,
	GITHUB,
	NAME,
	NPM,
	ORIGIN,
	PACKAGE,
} from "../../site.ts"

export const GET = async (): Promise<Response> =>
	new Response(`# ${NAME}

> ${DESCRIPTION}

Install: \`npm install ${PACKAGE}\`

## Docs

${docs
	.map(
		(doc) =>
			`- [${doc.title}](${ORIGIN}${docPath(doc.slug)}.md): ${doc.description}`,
	)
	.join("\n")}

## More

- [All docs in one file](${ORIGIN}/llms-full.txt)
- [GitHub](${GITHUB})
- [npm](${NPM})
`)

export const getConfig = async (): Promise<{ render: "static" }> => ({
	render: "static",
})
