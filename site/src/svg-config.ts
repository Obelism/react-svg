import setupReactSvg, { createSvgConfig } from "@obelism/react-svg"
import { svgMap } from "./svg-map.ts"

export const { Svg, SvgProvider, config } = setupReactSvg({
	svgMap,
	rootFolder: "/svgs",
})

// Without ids, `link` uses the definitions block, as the render type row says
export const linkedConfig = createSvgConfig({
	svgMap: Object.fromEntries(
		Object.entries(svgMap).map(([key, { width, height }]) => [
			key,
			{ width, height },
		]),
	),
	rootFolder: "/svgs",
	namespace: "_linked",
})
