"use client"

import type React from "react"
import { memo } from "react"

import { type LinkedSvgEntry, useLinkedSvgs } from "../functions/svgStore"
import { SvgGroup } from "./SvgGroup"

const HIDDEN_STYLE = Object.freeze({
	position: "absolute",
	width: 0,
	height: 0,
	overflow: "hidden",
	pointerEvents: "none",
}) satisfies React.CSSProperties

/**
 * The definitions block: the hidden svg element holding one definition per
 * linked svg, which the `type="link"` svgs elsewhere on the page point their
 * `<use>` at. Exists once per config.
 *
 * Reads the linked set from context, which is why it is a child of the provider
 * rather than inline in it — a provider cannot read the context it provides.
 */
export const SvgDefinitions = memo(() => {
	const linkedSvgs = useLinkedSvgs()

	if (linkedSvgs.length === 0) return null

	return (
		<svg
			width="0"
			height="0"
			// display: none makes browsers drop the gradients, masks and clip
			// paths inside it that the referencing svgs point at.
			style={HIDDEN_STYLE}
			aria-hidden="true"
		>
			<defs>
				{linkedSvgs.map((entry: LinkedSvgEntry) => (
					<SvgGroup key={entry.key} id={entry.id} url={entry.url} />
				))}
			</defs>
		</svg>
	)
})

SvgDefinitions.displayName = "SvgDefinitions"
