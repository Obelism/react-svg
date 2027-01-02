export type XmlElement = {
	name: string
	attributes: Record<string, string>
	/** Index just past the element's name in the source. */
	nameEnd: number
	/** Index just past the open tag's closing `>`. */
	tagEnd: number
	/** Attribute name → start and end of its value as written, inside the quotes. */
	valueSpans: Record<string, [number, number]>
	depth: number
}

export type XmlDocument = {
	root: XmlElement
	elements: XmlElement[]
	/** Index just past the root's end tag. */
	rootEnd: number
}

export type XmlResult =
	{ ok: true; document: XmlDocument } | { ok: false; reason: string }

const XML_NS = "http://www.w3.org/XML/1998/namespace"

const PREDEFINED_ENTITIES: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
}

// Code-unit predicates. A NaN code — a read past the end — is false in all of
// them, so a loop that scans off the string terminates on its own.
const isSpaceCode = (code: number): boolean =>
	code === 0x20 ||
	code === 0x09 ||
	code === 0x0a ||
	code === 0x0d ||
	code === 0x0c

const isNameStartCode = (code: number): boolean =>
	(code >= 65 && code <= 90) ||
	(code >= 97 && code <= 122) ||
	code === 95 ||
	(code >= 0xc0 && code <= 0xff)

const isNameCharCode = (code: number): boolean =>
	isNameStartCode(code) ||
	(code >= 0x30 && code <= 0x39) ||
	code === 0x2e ||
	code === 0x2d ||
	(code >= 0xb7 && code <= 0xff)

const isHexDigitCode = (code: number): boolean =>
	(code >= 0x30 && code <= 0x39) ||
	(code >= 0x61 && code <= 0x66) ||
	(code >= 0x41 && code <= 0x46)

const isDecDigitCode = (code: number): boolean => code >= 0x30 && code <= 0x39

const skipSpaceAt = (source: string, at: number): number => {
	let scan = at
	while (isSpaceCode(source.charCodeAt(scan))) scan++
	return scan
}

/** Index just past the run of name characters and colons at `at`. */
const skipNameAt = (source: string, at: number): number => {
	let scan = at
	while (
		isNameCharCode(source.charCodeAt(scan)) ||
		source.charCodeAt(scan) === 0x3a /* : */
	) {
		scan++
	}
	return scan
}

const isXmlChar = (code: number): boolean =>
	code === 0x9 ||
	code === 0xa ||
	code === 0xd ||
	(code >= 0x20 && code <= 0xd7ff) ||
	(code >= 0xe000 && code <= 0xfffd) ||
	(code >= 0x10000 && code <= 0x10ffff)

type Reference = { value: string; end: number }

/** A reference at `&`: one of the five predefined entities or a valid numeric one. */
const readReference = (source: string, at: number): Reference | null => {
	if (source.charCodeAt(at + 1) === 0x23 /* # */) {
		const hex = source.charCodeAt(at + 2) === 0x78 /* x */
		const start = at + (hex ? 3 : 2)
		const isDigit = hex ? isHexDigitCode : isDecDigitCode
		let scan = start
		while (isDigit(source.charCodeAt(scan))) scan++
		if (scan === start || source.charCodeAt(scan) !== 0x3b /* ; */) return null
		const text = source.slice(start, scan)
		if (text.length > (hex ? 6 : 7)) return null
		const code = parseInt(text, hex ? 16 : 10)
		if (!isXmlChar(code)) return null
		return { value: String.fromCodePoint(code), end: scan + 1 }
	}

	let scan = at + 1
	while (isNameCharCode(source.charCodeAt(scan))) scan++
	const name = source.slice(at + 1, scan)
	if (
		source.charCodeAt(scan) !== 0x3b /* ; */ ||
		!(name in PREDEFINED_ENTITIES)
	)
		return null
	return { value: PREDEFINED_ENTITIES[name] as string, end: scan + 1 }
}

/** Reads a quoted attribute value from its opening quote. */
const readAttributeValue = (source: string, at: number): Reference | null => {
	const quote = source.charCodeAt(at)
	if (quote !== 0x22 /* " */ && quote !== 0x27 /* ' */) return null
	let scan = at + 1
	let value = ""

	while (scan < source.length) {
		const code = source.charCodeAt(scan)
		if (code === quote) return { value, end: scan + 1 }
		if (code === 0x3c /* < */) return null
		if (code === 0x26 /* & */) {
			const reference = readReference(source, scan)
			if (!reference) return null
			value += reference.value
			scan = reference.end
			continue
		}
		const whole = source.codePointAt(scan) as number
		if (!isXmlChar(whole)) return null
		const char = String.fromCodePoint(whole)
		value += code === 0x0d || code === 0x0a || code === 0x09 ? " " : char
		scan += char.length
	}

	return null
}

type ParsedTag = {
	name: string
	attributes: Record<string, string>
	nameEnd: number
	end: number
	selfClosing: boolean
	valueSpans: Record<string, [number, number]>
}

const validQualifiedName = (name: string): boolean => {
	const colon = name.indexOf(":")
	if (colon === -1) return isNameStartCode(name.charCodeAt(0))
	return (
		colon > 0 &&
		isNameStartCode(name.charCodeAt(0)) &&
		!name.slice(colon + 1).includes(":") &&
		isNameStartCode(name.charCodeAt(colon + 1))
	)
}

/** Reads an open tag strictly from its `<`; `"duplicate"` carries the repeated name. */
const readTag = (
	source: string,
	start: number,
): ParsedTag | "fail" | { duplicate: string } => {
	let scan = start + 1
	if (!isNameStartCode(source.charCodeAt(scan))) return "fail"
	scan = skipNameAt(source, scan)
	const name = source.slice(start + 1, scan)
	if (!validQualifiedName(name)) return "fail"
	const nameEnd = scan
	const attributes: Record<string, string> = {}
	const valueSpans: Record<string, [number, number]> = {}

	for (;;) {
		const before = scan
		scan = skipSpaceAt(source, scan)
		if (source.charCodeAt(scan) === 0x3e /* > */) {
			return {
				name,
				attributes,
				valueSpans,
				nameEnd,
				end: scan + 1,
				selfClosing: false,
			}
		}
		if (source.startsWith("/>", scan)) {
			return {
				name,
				attributes,
				valueSpans,
				nameEnd,
				end: scan + 2,
				selfClosing: true,
			}
		}
		if (scan === before) return "fail"

		const attributeStart = scan
		if (!isNameStartCode(source.charCodeAt(scan))) return "fail"
		scan = skipNameAt(source, scan)
		const attribute = source.slice(attributeStart, scan)
		if (!validQualifiedName(attribute)) return "fail"

		scan = skipSpaceAt(source, scan)
		if (source.charCodeAt(scan) !== 0x3d /* = */) return "fail"
		scan = skipSpaceAt(source, scan + 1)

		const read = readAttributeValue(source, scan)
		if (!read) return "fail"
		if (attribute in attributes) return { duplicate: attribute }
		attributes[attribute] = read.value
		valueSpans[attribute] = [scan + 1, read.end - 1]
		scan = read.end
	}
}

const readCloseTag = (
	source: string,
	start: number,
): { name: string; end: number } | null => {
	let scan = start + 2
	if (!isNameStartCode(source.charCodeAt(scan))) return null
	scan = skipNameAt(source, scan)
	const name = source.slice(start + 2, scan)
	scan = skipSpaceAt(source, scan)
	if (source.charCodeAt(scan) !== 0x3e /* > */) return null
	return { name, end: scan + 1 }
}

const readComment = (source: string, start: number): number | null => {
	const end = source.indexOf("-->", start + 4)
	if (end === -1 || source.slice(start + 4, end).includes("--")) return null
	return end + 3
}

const readProcessingInstruction = (
	source: string,
	start: number,
): number | null => {
	let scan = start + 2
	if (!isNameStartCode(source.charCodeAt(scan))) return null
	while (isNameCharCode(source.charCodeAt(scan))) scan++
	const target = source.slice(start + 2, scan)
	if (target.toLowerCase() === "xml") return null
	const end = source.indexOf("?>", scan)
	return end === -1 ? null : end + 2
}

const readDoctype = (
	source: string,
	start: number,
): { end: number; hasSubset: boolean } | null => {
	let scan = start + "<!DOCTYPE".length
	if (!isSpaceCode(source.charCodeAt(scan))) return null
	let quote: number | undefined
	let hasSubset = false

	while (scan < source.length) {
		const code = source.charCodeAt(scan)
		if (quote !== undefined) {
			if (code === quote) quote = undefined
		} else if (code === 0x22 /* " */ || code === 0x27 /* ' */) {
			quote = code
		} else if (code === 0x5b /* [ */) {
			hasSubset = true
		} else if (code === 0x3e /* > */) {
			return { end: scan + 1, hasSubset }
		}
		scan++
	}

	return null
}

const readCdata = (source: string, start: number): number | null => {
	const end = source.indexOf("]]>", start + 9)
	return end === -1 ? null : end + 3
}

/** Validates text up to the next `<`; returns that index, or -1 when invalid. */
const readText = (source: string, start: number): number => {
	let scan = start
	while (scan < source.length) {
		const code = source.charCodeAt(scan)
		if (code === 0x3c /* < */) return scan
		if (code === 0x26 /* & */) {
			const reference = readReference(source, scan)
			if (!reference) return -1
			scan = reference.end
			continue
		}
		if (code === 0x5d /* ] */ && source.startsWith("]]>", scan)) return -1
		const whole = source.codePointAt(scan) as number
		if (!isXmlChar(whole)) return -1
		scan += whole > 0xffff ? 2 : 1
	}
	return scan
}

/** Reads the XML declaration; reports whether it declares an encoding other than UTF-8. */
const readXmlDeclaration = (
	source: string,
	at: number,
): { end: number; nonUtf8: boolean } | null => {
	const end = source.indexOf("?>", at + 5)
	if (end === -1) return null
	const body = source.slice(at + 5, end)
	const version = /^ +version\s*=\s*(?:"1\.[0-9]+"|'1\.[0-9]+')/.exec(body)
	if (!version) return null
	let rest = body.slice(version[0].length)
	const encoding = /^ +encoding\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(rest)
	if (encoding) rest = rest.slice(encoding[0].length)
	const standalone = /^ +standalone\s*=\s*(?:"(?:yes|no)"|'(?:yes|no)')/.exec(
		rest,
	)
	if (standalone) rest = rest.slice(standalone[0].length)
	if (!/^ *$/.test(rest)) return null
	const declared = encoding?.[1] ?? encoding?.[2]
	return {
		end: end + 2,
		nonUtf8: declared !== undefined && !/^utf-8$/i.test(declared),
	}
}

const checkPrefixes = (
	name: string,
	attributes: Record<string, string>,
	namespaces: Map<string, string>,
): string | null => {
	const elementColon = name.indexOf(":")
	if (elementColon !== -1) {
		const prefix = name.slice(0, elementColon)
		if (!namespaces.has(prefix)) {
			return `uses the undeclared namespace prefix "${prefix}"`
		}
	}
	for (const attribute of Object.keys(attributes)) {
		if (attribute === "xmlns" || attribute.startsWith("xmlns:")) continue
		const colon = attribute.indexOf(":")
		if (colon === -1) continue
		const prefix = attribute.slice(0, colon)
		if (prefix === "xml" || namespaces.has(prefix)) continue
		return `uses the undeclared namespace prefix "${prefix}"`
	}
	return null
}

/** Two prefixes bound to one namespace make `a:x` and `b:x` the same attribute. */
const repeatsExpandedName = (
	attributes: Record<string, string>,
	namespaces: Map<string, string>,
): boolean => {
	const seen = new Set<string>()
	for (const attribute of Object.keys(attributes)) {
		const colon = attribute.indexOf(":")
		if (colon === -1 || attribute.startsWith("xmlns:")) continue
		const namespace = namespaces.get(attribute.slice(0, colon))
		const expanded = `${namespace} ${attribute.slice(colon + 1)}`
		if (seen.has(expanded)) return true
		seen.add(expanded)
	}
	return false
}

type Frame = { name: string; namespaces: Map<string, string> }

/**
 * Reads `source` as XML Namespaces well-formed XML, consuming it to the very
 * end or rejecting it. A DOCTYPE internal subset and a non-UTF-8 encoding in
 * the XML declaration are rejected too.
 */
export const readXml = (source: string): XmlResult => {
	const bad = (): XmlResult => ({ ok: false, reason: "not well-formed XML" })
	let at = source.charCodeAt(0) === 0xfeff ? 1 : 0

	if (
		source.startsWith("<?xml", at) &&
		isSpaceCode(source.charCodeAt(at + 5))
	) {
		const declaration = readXmlDeclaration(source, at)
		if (!declaration) return bad()
		if (declaration.nonUtf8)
			return { ok: false, reason: "declares an encoding other than UTF-8" }
		at = declaration.end
	}

	const skipMisc = (): boolean => {
		for (;;) {
			at = skipSpaceAt(source, at)
			if (source.startsWith("<!--", at)) {
				const end = readComment(source, at)
				if (end === null) return false
				at = end
				continue
			}
			if (source.startsWith("<?", at)) {
				const end = readProcessingInstruction(source, at)
				if (end === null) return false
				at = end
				continue
			}
			return true
		}
	}

	for (;;) {
		if (!skipMisc()) return bad()
		if (!source.startsWith("<!DOCTYPE", at)) break
		const doctype = readDoctype(source, at)
		if (!doctype) return bad()
		if (doctype.hasSubset) {
			return {
				ok: false,
				reason: "has a doctype subset, which can define entities",
			}
		}
		at = doctype.end
	}

	const elements: XmlElement[] = []
	const stack: Frame[] = []
	let root: XmlElement | null = null
	let rootEnd = 0

	for (;;) {
		if (at >= source.length) {
			if (stack.length > 0 || !root) return bad()
			return { ok: true, document: { root, elements, rootEnd } }
		}

		if (source.charCodeAt(at) !== 0x3c /* < */) {
			const end = readText(source, at)
			if (end === -1) return bad()
			if (stack.length === 0) {
				if (/\S/.test(source.slice(at, end))) return bad()
			}
			at = end
			continue
		}

		if (source.startsWith("</", at)) {
			const closing = readCloseTag(source, at)
			const top = stack.pop()
			if (!closing || !top || top.name !== closing.name) return bad()
			at = closing.end
			if (stack.length === 0) rootEnd = at
			continue
		}
		if (source.startsWith("<!--", at)) {
			const end = readComment(source, at)
			if (end === null) return bad()
			at = end
			continue
		}
		if (source.startsWith("<![CDATA[", at)) {
			if (stack.length === 0) return bad()
			const end = readCdata(source, at)
			if (end === null) return bad()
			at = end
			continue
		}
		if (source.startsWith("<?", at)) {
			const end = readProcessingInstruction(source, at)
			if (end === null) return bad()
			at = end
			continue
		}
		if (source.startsWith("<!", at) || (root !== null && stack.length === 0)) {
			return bad()
		}

		const parsed = readTag(source, at)
		if (parsed === "fail") return bad()
		if ("duplicate" in parsed) {
			return {
				ok: false,
				reason: `declares the attribute ${parsed.duplicate} twice`,
			}
		}

		const inherited = stack.length > 0 ? stack[stack.length - 1] : undefined
		const namespaces = new Map<string, string>(
			inherited ? inherited.namespaces : [["xml", XML_NS]],
		)
		for (const [attribute, value] of Object.entries(parsed.attributes)) {
			if (attribute === "xmlns") namespaces.set("", value)
			else if (attribute.startsWith("xmlns:")) {
				const prefix = attribute.slice(6)
				if (
					!prefix ||
					prefix.includes(":") ||
					!isNameStartCode(prefix.charCodeAt(0)) ||
					!value
				) {
					return bad()
				}
				namespaces.set(prefix, value)
			}
		}
		const prefixProblem = checkPrefixes(
			parsed.name,
			parsed.attributes,
			namespaces,
		)
		if (prefixProblem) return { ok: false, reason: prefixProblem }
		if (repeatsExpandedName(parsed.attributes, namespaces)) return bad()

		const element: XmlElement = {
			name: parsed.name,
			attributes: parsed.attributes,
			nameEnd: parsed.nameEnd,
			tagEnd: parsed.end,
			valueSpans: parsed.valueSpans,
			depth: stack.length,
		}
		if (!root) {
			root = element
			if (parsed.selfClosing) rootEnd = parsed.end
		}
		elements.push(element)
		at = parsed.end
		if (!parsed.selfClosing) stack.push({ name: parsed.name, namespaces })
	}
}
