import type { SvgEntry } from "../config/types"
import { joinSvgPath } from "./formatSvgPath"

const SCHEME = /^[a-zA-Z][a-zA-Z\d+.-]*:/

const isAbsolute = (url: string): boolean => {
	const trimmed = url.trim()
	return /^[\\/]{2}/.test(trimmed) || SCHEME.test(trimmed)
}

const spriteHref = (
	{ sprite }: SvgEntry,
	key: string,
	rootFolder: string | undefined,
): string | undefined => {
	if (!sprite || typeof rootFolder !== "string") return
	if (sprite.includes("#") || key.includes("#")) return
	const url = joinSvgPath(rootFolder, sprite)
	return isAbsolute(url) ? undefined : `${url}#${key}`
}

const fileHref = ({ id }: SvgEntry, url: string): string | undefined =>
	id && !url.includes("#") && !isAbsolute(url) ? `${url}#${id}` : undefined

/**
 * Where a `link` render can point its `<use>` without a provider, if anywhere:
 * the entry's sprite, else its own file. See docs/adr/0006 and 0007.
 */
export const getDirectHref = (
	entry: SvgEntry,
	key: string,
	url: string,
	rootFolder: string | undefined,
	onLoad: (() => void) | undefined,
): string | undefined =>
	onLoad === undefined
		? (spriteHref(entry, key, rootFolder) ?? fileHref(entry, url))
		: undefined
