import { DESCRIPTION, DOCS, GITHUB, NAME, NPM, PACKAGE } from "../../site.ts"

export const GET = async (): Promise<Response> =>
	new Response(`# ${NAME}

> ${DESCRIPTION}

Install: \`npm install ${PACKAGE}\`

- [Docs](${DOCS})
- [GitHub](${GITHUB})
- [npm](${NPM})
`)

export const getConfig = async (): Promise<{ render: "static" }> => ({
	render: "static",
})
