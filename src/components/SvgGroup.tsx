"use client"

import { memo } from "react"

import { useSvgMarkup } from "../functions/svgStore"

export type SvgGroupProps = {
	url: string
	// biome-ignore lint/suspicious/noExplicitAny: pass-through bag spread onto <g>; unknown breaks JSX spreading (verified via tsc)
	[x: string]: any
}

/**
 * Drops one svg's markup into a `<g>`. Used inline (inside a `<svg>`) and by
 * the definitions block.
 *
 * Knows nothing but its url — not the svg config, not the linked set. Its
 * `markup` is the stored, frozen object, so handing it to React again does not
 * touch the DOM inside the group.
 */
export const SvgGroup = memo(({ url, ...rest }: SvgGroupProps) => {
	const markup = useSvgMarkup(url)

	if (!markup) return null

	return (
		<g
			{...rest}
			// biome-ignore lint/security/noDangerouslySetInnerHtml: injecting fetched svg markup is what the inline and link render types are; the content is the svg file the consumer declared in their svg map, not user input
			dangerouslySetInnerHTML={markup}
		/>
	)
})

SvgGroup.displayName = "SvgGroup"
