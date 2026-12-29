import type { SvgEntry } from "../config/types"

const SCHEME = /^[a-zA-Z][a-zA-Z\d+.-]*:/

const isAbsolute = (url: string): boolean =>
	url.startsWith("//") || SCHEME.test(url)

/**
 * Whether a `link` render can point a `<use>` straight at the svg file instead
 * of going through the definitions block. See docs/adr/0006.
 */
export const canReferenceDirectly = (
	entry: SvgEntry,
	url: string,
	onLoad: (() => void) | undefined,
): boolean => !!entry.id && onLoad === undefined && !isAbsolute(url)
