"use client"

import { memo, useCallback, useEffect, useRef } from "react"
import type { SvgMap, SvgRendererProps } from "../config/types"
import { useOnLoadOnce } from "../functions/useOnLoadOnce"

export type SvgImageProps<SvgMapT extends SvgMap = SvgMap> =
	SvgRendererProps<SvgMapT>

/**
 * The `type="external"` render: a plain lazy loaded `<img>` that reserves the
 * right aspect ratio from the svg map so it never causes a layout shift.
 *
 * An adapter at the renderer seam — the same props a consumer renderer gets.
 * See docs/adr/0004.
 */
export const SvgImage = memo(
	({
		// Destructured to keep it out of `rest`; `<img>` has no `svg` attribute.
		svg: _svg,
		url,
		entry,
		loading = "lazy",
		alt,
		style,
		onLoad,
		// A prop from React 19 on, which the internal ref would overwrite.
		ref,
		...rest
	}: SvgImageProps) => {
		const imgRef = useRef<HTMLImageElement>(null)
		const notifyLoaded = useOnLoadOnce(url, onLoad)
		const mergedRef = useCallback(
			(
				img: HTMLImageElement | null,
			): ReturnType<React.RefCallback<Element>> => {
				imgRef.current = img
				if (typeof ref === "function") return ref(img)
				if (ref) ref.current = img
			},
			[ref],
		)

		// An image served from memory can be complete before its load listener
		// is attached, so check on mount as well.
		useEffect(() => {
			const img = imgRef.current
			if (!img?.complete) return
			if (img.naturalWidth > 0) {
				notifyLoaded()
				return
			}
			let active = true
			// A broken image is complete too, but so is, in some browsers, a valid
			// svg without a natural width. Only decode tells them apart.
			img.decode?.().then(
				() => {
					if (active) notifyLoaded()
				},
				() => {},
			)
			return () => {
				active = false
			}
		}, [notifyLoaded])

		// A plain <img> on purpose: the external render type exists to hand the
		// svg to the browser as a file. Framework image components re-encode and
		// proxy raster images, which an svg neither needs nor survives intact.
		return (
			<img
				{...rest}
				onLoad={notifyLoaded}
				ref={mergedRef}
				style={{
					aspectRatio: `${entry.width}/${entry.height}`,
					position: "relative",
					...style,
				}}
				alt={alt ?? entry.alt ?? ""}
				src={url}
				loading={loading}
			/>
		)
	},
)

SvgImage.displayName = "SvgImage"
