import type { SvgEntry } from "../config/types"

// The nested file `<svg>` applies its own viewBox origin.
export const formatSvgViewBox = ({ width, height }: SvgEntry) =>
	`0 0 ${width} ${height}`
