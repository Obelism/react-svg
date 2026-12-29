import { ORIGIN } from "../site.ts"
import type { DocSource } from "./load.ts"

export const docMarkdown = (doc: DocSource): string =>
	`# ${doc.title}

${doc.description}

${doc.body.replaceAll("](/", `](${ORIGIN}/`)}
`
