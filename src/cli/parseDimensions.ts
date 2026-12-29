import type { SvgEntry } from "../config/types"

export type Dimensions = Pick<SvgEntry, "width" | "height">

export type DimensionsResult = { dimensions: Dimensions } | { error: string }

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
const ABSOLUTE_LENGTH = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(?:px)?$/i

const isSpace = (char: string | undefined): boolean =>
	char === " " ||
	char === "\t" ||
	char === "\n" ||
	char === "\r" ||
	char === "\f"

const isNameChar = (char: string | undefined): boolean =>
	char !== undefined && !isSpace(char) && !"/>=<".includes(char)

const skipSpace = (source: string, at: number): number => {
	while (isSpace(source[at])) at++
	return at
}

/** Index just past the comment opened at `open`, or -1 when unclosed. */
const skipComment = (source: string, open: number): number => {
	const end = source.indexOf("-->", open + 4)
	return end === -1 ? -1 : end + 3
}

/** Index just past the doctype starting at `start`, or -1 when unclosed. */
const skipDoctype = (source: string, start: number): number => {
	let scan = start + "<!doctype".length
	let quote: string | undefined
	let depth = 0

	while (scan < source.length) {
		const char = source[scan]
		if (quote) {
			if (char === quote) quote = undefined
		} else if (char === '"' || char === "'") {
			quote = char
		} else if (source.startsWith("<!--", scan)) {
			scan = skipComment(source, scan)
			if (scan === -1) return -1
			continue
		} else if (source.startsWith("<?", scan)) {
			const end = source.indexOf("?>", scan + 2)
			if (end === -1) return -1
			scan = end + 2
			continue
		} else if (char === "[") {
			depth++
		} else if (char === "]") {
			depth--
		} else if (char === ">" && depth <= 0) {
			return scan + 1
		}
		scan++
	}

	return -1
}

const rootStart = (source: string): number => {
	let at = 0

	for (;;) {
		at = skipSpace(source, at)

		let next: number
		if (source.startsWith("<?", at)) {
			const close = source.indexOf("?>", at + 2)
			next = close === -1 ? -1 : close + 2
		} else if (source.startsWith("<!--", at)) {
			next = skipComment(source, at)
		} else if (source.slice(at, at + 9).toLowerCase() === "<!doctype") {
			next = skipDoctype(source, at)
		} else {
			return at
		}

		if (next === -1) return -1
		at = next
	}
}

type OpenTag = { name: string; attributes: Record<string, string> }

const parseOpenTag = (source: string, start: number): OpenTag | null => {
	let scan = start + 1
	while (isNameChar(source[scan])) scan++
	const name = source.slice(start + 1, scan)
	const attributes: Record<string, string> = {}

	for (;;) {
		scan = skipSpace(source, scan)
		if (scan >= source.length) return null
		if (source[scan] === ">") return { name, attributes }
		if (source.slice(scan, scan + 2) === "/>") return { name, attributes }
		if (!isNameChar(source[scan])) return null

		const nameStart = scan
		while (isNameChar(source[scan])) scan++
		const attribute = source.slice(nameStart, scan)

		scan = skipSpace(source, scan)
		if (source[scan] !== "=") {
			attributes[attribute] = ""
			continue
		}

		scan = skipSpace(source, scan + 1)
		const quote = source[scan]
		if (quote !== '"' && quote !== "'") return null

		const valueStart = scan + 1
		const valueEnd = source.indexOf(quote, valueStart)
		if (valueEnd === -1) return null

		attributes[attribute] = source.slice(valueStart, valueEnd)
		scan = valueEnd + 1
	}
}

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
	const document = source.charCodeAt(0) === 0xfeff ? source.slice(1) : source
	const start = rootStart(document)
	if (start === -1 || document[start] !== "<")
		return { error: "no <svg> root element" }

	const root = parseOpenTag(document, start)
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
