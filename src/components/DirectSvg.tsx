"use client"

import { memo } from "react"
import type { SvgMap, SvgRendererProps } from "../config/types"
import { BaseSvg } from "./BaseSvg"

export type DirectSvgProps<SvgMapT extends SvgMap = SvgMap> =
	SvgRendererProps<SvgMapT>

/**
 * A `link` render pointing its `<use>` straight at the svg file, for an entry
 * with an `id`: the browser fetches the file, without this library's fetch or
 * a definitions block. See docs/adr/0006.
 *
 * An adapter at the renderer seam. It needs no provider, so it also stands in
 * for the inline fallback a link render would otherwise take. See
 * docs/adr/0004.
 */
export const DirectSvg = memo(
	({
		// `<svg>` has no url, loading or onLoad attribute, and the entry's id
		// belongs to the file, not the element.
		svg: _svg,
		entry,
		url,
		loading: _loading,
		onLoad: _onLoad,
		alt,
		...rest
	}: DirectSvgProps) => (
		<BaseSvg {...rest} entry={entry} alt={alt}>
			<use x="0" y="0" href={`${url}#${entry.id}`} />
		</BaseSvg>
	),
)

DirectSvg.displayName = "DirectSvg"
