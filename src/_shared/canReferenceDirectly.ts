import type { SvgEntry } from "../config/types"

const SCHEME = /^[a-zA-Z][a-zA-Z\d+.-]*:/

const isAbsolute = (url: string): boolean =>
	/^[\\/]{2}/.test(url) || SCHEME.test(url)

/** A `link` render can point a `<use>` straight at the file. Needs no provider. See docs/adr/0006. */
export const canReferenceDirectly = (
	entry: SvgEntry,
	url: string,
	onLoad: (() => void) | undefined,
): boolean => {
	const trimmed = url.trim()
	return (
		!!entry.id &&
		onLoad === undefined &&
		!trimmed.includes("#") &&
		!isAbsolute(trimmed)
	)
}
