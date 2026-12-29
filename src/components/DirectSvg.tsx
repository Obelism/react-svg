"use client"

import { memo } from "react"
import type { SvgMap, SvgRendererProps } from "../config/types"
import { BaseSvg } from "./BaseSvg"

export type DirectSvgProps<SvgMapT extends SvgMap = SvgMap> =
	SvgRendererProps<SvgMapT>

/** A `link` render that points its `<use>` at the svg file. Needs no provider. See docs/adr/0006. */
export const DirectSvg = memo(
	({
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
