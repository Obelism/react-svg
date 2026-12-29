import type { Plugin } from "vite"
import { createHighlighter, THEME } from "./highlight.ts"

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
			const shiki = await createHighlighter()
			const html = Object.entries(SAMPLES).map(([name, code]) => [
				name,
				shiki.codeToHtml(code, { lang: "tsx", theme: THEME.name }),
			])
			return `export default ${JSON.stringify(Object.fromEntries(html))}`
		},
	}
}
