import { ORIGIN } from "../site.ts"
import type { DocSource } from "./load.ts"

/** A page as markdown, readable away from the site. */
export const docMarkdown = (doc: DocSource): string =>
	`# ${doc.title}

${doc.description}

${doc.body.replaceAll("](/", `](${ORIGIN}/`)}
`
