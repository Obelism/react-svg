"use client"

import { useCallback, useRef } from "react"

/**
 * Reports one load per url: `notify` is stable, fires the latest `onLoad` at
 * most once for a given url, and again when the url changes. A ref keeps a new
 * `onLoad` identity per render from re-firing the effect that calls `notify`.
 */
export const useOnLoadOnce = (url: string, onLoad?: () => void) => {
	const onLoadRef = useRef(onLoad)
	onLoadRef.current = onLoad

	const notifiedUrl = useRef<string | null>(null)

	return useCallback(() => {
		if (notifiedUrl.current === url) return
		notifiedUrl.current = url
		onLoadRef.current?.()
	}, [url])
}
