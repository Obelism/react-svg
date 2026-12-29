export type OpenTag = {
	name: string
	attributes: Record<string, string>
}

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

const skipName = (source: string, at: number): number => {
	let scan = at
	while (isNameChar(source[scan])) scan++
	return scan
}

/** Index just past the tag starting at `start`, or -1 when malformed. */
export const openTagEnd = (source: string, start: number): number => {
	let scan = skipName(source, start + 1)

	for (;;) {
		scan = skipSpace(source, scan)
		if (scan >= source.length) return -1
		if (source[scan] === ">") return scan + 1
		if (source.slice(scan, scan + 2) === "/>") return scan + 2
		if (!isNameChar(source[scan])) return -1

		scan = skipName(source, scan)
		scan = skipSpace(source, scan)
		if (source[scan] !== "=") continue

		scan = skipSpace(source, scan + 1)
		const quote = source[scan]
		if (quote !== '"' && quote !== "'") return -1
		const valueEnd = source.indexOf(quote, scan + 1)
		if (valueEnd === -1) return -1
		scan = valueEnd + 1
	}
}

const isDoctypeAt = (source: string, at: number): boolean =>
	source.slice(at, at + 9).toLowerCase() === "<!doctype"

/** First element's start: past a leading BOM, XML declaration, comments and doctype, or -1. */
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

export const parseOpenTag = (source: string, start: number): OpenTag | null => {
	const end = openTagEnd(source, start)
	if (end === -1) return null

	let scan = skipName(source, start + 1)
	const name = source.slice(start + 1, scan)
	const attributes: Record<string, string> = {}

	for (;;) {
		scan = skipSpace(source, scan)
		if (source[scan] === ">") return { name, attributes }
		if (source.slice(scan, scan + 2) === "/>") return { name, attributes }

		const nameStart = scan
		scan = skipName(source, scan)
		const attribute = source.slice(nameStart, scan)

		scan = skipSpace(source, scan)
		if (source[scan] !== "=") {
			attributes[attribute] = ""
			continue
		}

		scan = skipSpace(source, scan + 1)
		const quote = source[scan] as string
		const valueEnd = source.indexOf(quote, scan + 1)
		attributes[attribute] = source.slice(scan + 1, valueEnd)
		scan = valueEnd + 1
	}
}

export type Tag =
	| {
			kind: "open"
			name: string
			attributes: Record<string, string>
			selfClosing: boolean
			start: number
			end: number
	  }
	| { kind: "close"; name: string; start: number; end: number }
	| { kind: "ignored"; start: number; end: number }
	| { kind: "text"; start: number; end: number }

const until = (source: string, from: number, closing: string): number => {
	const end = source.indexOf(closing, from)
	return end === -1 ? source.length : end + closing.length
}

/** The next token of markup from `at`: an element tag, a run of text, or markup to ignore. */
export const scanMarkup = (source: string, at: number): Tag => {
	if (at >= source.length) return { kind: "text", start: at, end: at }

	if (source[at] !== "<" || !/[a-zA-Z_!?]/.test(source[at + 1] ?? "")) {
		const next = source.indexOf("<", at)
		return { kind: "text", start: at, end: next === -1 ? source.length : next }
	}

	if (source.startsWith("<!--", at)) {
		return { kind: "ignored", start: at, end: until(source, at + 4, "-->") }
	}
	if (source.startsWith("<![CDATA[", at)) {
		return { kind: "ignored", start: at, end: until(source, at + 9, "]]>") }
	}
	if (source.startsWith("<?", at)) {
		return { kind: "ignored", start: at, end: until(source, at + 2, "?>") }
	}
	if (source[at + 1] === "!") {
		return { kind: "ignored", start: at, end: until(source, at + 2, ">") }
	}

	const end = openTagEnd(source, at)

	if (source[at + 1] === "/") {
		return {
			kind: "close",
			name: source.slice(at + 2, skipName(source, at + 2)),
			start: at,
			end: end === -1 ? until(source, at + 2, ">") : end,
		}
	}

	const tag = parseOpenTag(source, at)
	if (!tag) {
		const close = source.indexOf(">", at)
		return {
			kind: "ignored",
			start: at,
			end: close === -1 ? source.length : close + 1,
		}
	}

	return {
		kind: "open",
		...tag,
		selfClosing: source.slice(at, end).endsWith("/>"),
		start: at,
		end,
	}
}
