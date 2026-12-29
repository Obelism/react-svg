import type { SvgEntry } from "../config/types"
import { parseOpenTag, rootStart } from "./parseTags"

export type Dimensions = Pick<SvgEntry, "width" | "height">

export type DimensionsResult = { dimensions: Dimensions } | { error: string }

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
const ABSOLUTE_LENGTH = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(?:px)?$/i

const parseAbsoluteLength = (value: string | undefined): number | null => {
	if (value === undefined) return null
	const match = ABSOLUTE_LENGTH.exec(value.trim())
	if (!match) return null
	const number = Number(match[1])
	return Number.isFinite(number) ? number : null
}

const parseNumber = (value: string): number | null => {
	const trimmed = value.trim()
	if (!NUMBER.test(trimmed)) return null
	const number = Number(trimmed)
	return Number.isFinite(number) ? number : null
}

const parseViewBox = (value: string | undefined): Dimensions | null => {
	if (value === undefined) return null
	const parts = value.trim().split(/[\s,]+/)
	if (parts.length !== 4) return null
	const numbers = parts.map(parseNumber)
	if (numbers.some((number) => number === null)) return null
	const width = numbers[2] as number
	const height = numbers[3] as number
	if (width <= 0 || height <= 0) return null
	return { width, height }
}

const isFullPercentage = (value: string): boolean => value.trim() === "100%"

/** Neither or both 100%: the viewBox is what sizes the entry. */
const fallsBackToViewBox = (
	width: string | undefined,
	height: string | undefined,
): boolean =>
	(width === undefined || isFullPercentage(width)) &&
	(height === undefined || isFullPercentage(height))

const describe = (value: string | undefined): string =>
	value === undefined ? "missing" : `"${value.trim()}"`

const sized = (
	message: string,
	width: string | undefined,
	height: string | undefined,
): { error: string } => ({
	error: `${message}; got width=${describe(width)} height=${describe(height)}`,
})

export const parseDimensions = (source: string): DimensionsResult => {
	const start = rootStart(source)
	if (start === -1 || source[start] !== "<")
		return { error: "no <svg> root element" }

	const root = parseOpenTag(source, start)
	if (!root) return { error: "the root tag is malformed" }
	if (root.name !== "svg")
		return { error: `root element is <${root.name}>, not <svg>` }

	const widthAttr = root.attributes.width
	const heightAttr = root.attributes.height

	const percentages = fallsBackToViewBox(widthAttr, heightAttr)

	if (widthAttr !== undefined && heightAttr !== undefined && !percentages) {
		const width = parseAbsoluteLength(widthAttr)
		const height = parseAbsoluteLength(heightAttr)
		if (width === null || height === null)
			return sized(
				"width/height must be absolute numbers (unitless or px)",
				widthAttr,
				heightAttr,
			)
		if (width <= 0 || height <= 0)
			return sized("width/height must be positive", widthAttr, heightAttr)
		return { dimensions: { width, height } }
	}

	if (percentages) {
		const viewBox = parseViewBox(root.attributes.viewBox)
		if (viewBox) return { dimensions: viewBox }
		return {
			error: root.attributes.viewBox
				? `viewBox must be four numbers with a positive width and height; got "${root.attributes.viewBox}"`
				: "no width/height and no viewBox to take them from",
		}
	}

	return sized("width and height must both be set", widthAttr, heightAttr)
}
