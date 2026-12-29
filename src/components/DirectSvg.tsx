"use client"

import type React from "react"
import { memo } from "react"
import { getDirectHref } from "../_shared/getDirectHref"
import { useSvgConfig } from "../config/SvgConfigContext"
import type { SvgMap, SvgRendererProps } from "../config/types"
import { BaseSvg } from "./BaseSvg"

export type DirectSvgProps<SvgMapT extends SvgMap = SvgMap> =
	SvgRendererProps<SvgMapT>

/** A `link` render that points its `<use>` at a file. Needs no provider. See docs/adr/0006. */
export const DirectSvg = memo(
	({
		svg,
		entry,
		url,
		loading: _loading,
		onLoad,
		alt,
		...rest
	}: DirectSvgProps): React.JSX.Element => {
		const { rootFolder } = useSvgConfig()
		const href = getDirectHref(entry, String(svg), url, rootFolder, onLoad)

		return (
			<BaseSvg {...rest} entry={entry} alt={alt}>
				<use x="0" y="0" href={href} />
			</BaseSvg>
		)
	},
)

DirectSvg.displayName = "DirectSvg"
