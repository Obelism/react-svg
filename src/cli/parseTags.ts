export type OpenTag = {
	name: string
	attributes: Record<string, string>
	/** Index just past the tag's closing `>`. */
	end: number
	/** Index just past the element name. */
	nameEnd: number
	selfClosing: boolean
}

const isSpace = (char: string | undefined): boolean =>
	char === " " ||
	char === "\t" ||
	char === "\n" ||
	char === "\r" ||
	char === "\f"

const isNameStartChar = (char: string | undefined): boolean =>
	char !== undefined &&
	(/[A-Za-z_]/.test(char) ||
		(char.charCodeAt(0) >= 0xc0 && char.charCodeAt(0) <= 0xff))

const isNameChar = (char: string | undefined): boolean =>
	char !== undefined &&
	(isNameStartChar(char) ||
		/[0-9.-]/.test(char) ||
		(char.charCodeAt(0) >= 0xb7 && char.charCodeAt(0) <= 0xff))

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

const isDoctypeAt = (source: string, at: number): boolean =>
	source.slice(at, at + 9).toLowerCase() === "<!doctype"

/** Index of the root element: past a BOM, XML declaration, comments and doctype, or -1. */
export const rootStart = (source: string): number => {
	let at = source.charCodeAt(0) === 0xfeff ? 1 : 0

	for (;;) {
		at = skipSpace(source, at)

		let next: number
		if (source.startsWith("<?", at)) {
			const close = source.indexOf("?>", at + 2)
			next = close === -1 ? -1 : close + 2
		} else if (source.startsWith("<!--", at)) {
			next = skipComment(source, at)
		} else if (isDoctypeAt(source, at)) {
			next = skipDoctype(source, at)
		} else {
			return at
		}

		if (next === -1) return -1
		at = next
	}
}

/**
 * Walk the open tag starting at `start`, tolerant of malformed input: the
 * dimension parser accepts files the strict XML reader would reject.
 */
export const readOpenTag = (source: string, start: number): OpenTag | null => {
	let scan = start + 1
	if (!isNameStartChar(source[scan])) return null
	while (isNameChar(source[scan])) scan++
	const name = source.slice(start + 1, scan)
	const nameEnd = scan
	const attributes: Record<string, string> = {}

	for (;;) {
		scan = skipSpace(source, scan)
		if (scan >= source.length) return null
		if (source[scan] === ">")
			return { name, attributes, end: scan + 1, nameEnd, selfClosing: false }
		if (source.slice(scan, scan + 2) === "/>")
			return { name, attributes, end: scan + 2, nameEnd, selfClosing: true }
		if (!isNameChar(source[scan]) && source[scan] !== ":") return null

		const attributeStart = scan
		while (isNameChar(source[scan]) || source[scan] === ":") scan++
		const attribute = source.slice(attributeStart, scan)

		scan = skipSpace(source, scan)
		if (source[scan] !== "=") {
			attributes[attribute] = ""
			continue
		}

		scan = skipSpace(source, scan + 1)
		const quote = source[scan]
		if (quote !== '"' && quote !== "'") return null
		const valueEnd = source.indexOf(quote, scan + 1)
		if (valueEnd === -1) return null
		attributes[attribute] = source.slice(scan + 1, valueEnd)
		scan = valueEnd + 1
	}
}
