import { createHighlighterCore } from "shiki/core"
import { createJavaScriptRegexEngine } from "shiki/engine/javascript"
import tsx from "shiki/langs/tsx.mjs"
import type { Plugin } from "vite"

const colored = (
	foreground: string,
	...scope: string[]
): { scope: string[]; settings: { foreground: string } } => ({
	scope,
	settings: { foreground },
})

const THEME = {
	name: "obelism",
	type: "dark" as const,
	colors: { "editor.background": "#1f1d1b", "editor.foreground": "#f2f0ec" },
	tokenColors: [
		colored("#8b857e", "comment", "punctuation.definition.comment"),
		colored(
			"#9cc3f5",
			"string",
			"string punctuation.definition",
			"support.type.property-name",
		),
		colored(
			"#f2a15b",
			"keyword",
			"storage",
			"constant.numeric",
			"constant.language",
			"entity.name.command",
		),
		colored("#f2f0ec", "keyword.operator", "storage.type.function.arrow"),
		colored("#f2a15b", "keyword.operator.new", "keyword.operator.expression"),
	],
}

const SAMPLES = {
	config: `import setupReactSvg from '@obelism/react-svg'
import { svgMap } from './svg-map'

export const { Svg, SvgProvider, config } =
  setupReactSvg({ svgMap, rootFolder: '/svgs' })`,
	page: `import { Svg, SvgProvider, config } from '../svg-config'

export default function Page() {
  return (
    <SvgProvider config={config}>
      <Svg svg="bag" />
      <Svg svg="tee" type="inline" />
    </SvgProvider>
  )
}`,
}

const ID = "virtual:code-samples"

/** Highlights while building, so no highlighter is in any bundle. */
export function codeSamples(): Plugin {
	return {
		name: "code-samples",
		resolveId: (id): string | undefined => (id === ID ? `\0${ID}` : undefined),
		async load(id): Promise<string | undefined> {
			if (id !== `\0${ID}`) {
				return
			}
			const shiki = await createHighlighterCore({
				themes: [THEME],
				langs: [tsx],
				engine: createJavaScriptRegexEngine(),
			})
			const html = Object.entries(SAMPLES).map(([name, code]) => [
				name,
				shiki.codeToHtml(code, { lang: "tsx", theme: "obelism" }),
			])
			return `export default ${JSON.stringify(Object.fromEntries(html))}`
		},
	}
}
