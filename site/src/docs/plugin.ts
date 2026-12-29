import type { Plugin } from "vite"
import { createHighlighter } from "../highlight.ts"
import { loadDocs } from "./load.ts"
import { renderMarkdown } from "./markdown.ts"

const ID = "virtual:docs"

/** Renders while building, so neither marked nor shiki is in any bundle. */
export function docs(): Plugin {
	let folder = ""
	return {
		name: "docs",
		configResolved(config): void {
			folder = `${config.root}/content/docs`
		},
		resolveId: (id): string | undefined => (id === ID ? `\0${ID}` : undefined),
		async load(id): Promise<string | undefined> {
			if (id !== `\0${ID}`) {
				return
			}
			const shiki = await createHighlighter()
			const pages = (await loadDocs(folder)).map((doc) => {
				this.addWatchFile(`${folder}/${doc.slug}.md`)
				return { ...doc, ...renderMarkdown(doc.body, shiki) }
			})
			return `export default ${JSON.stringify(pages)}`
		},
	}
}
