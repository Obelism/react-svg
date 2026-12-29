"use client"

import { useMemo, useRef } from "react"

/**
 * Reports one load per url, and again when the url changes. The ref keeps a
 * new `onLoad` identity per render from re-firing the effect that calls the
 * returned notify.
 */
export const useOnLoadOnce = (
	url: string,
	onLoad?: () => void,
): (() => void) => {
	const onLoadRef = useRef(onLoad)
	onLoadRef.current = onLoad

	// biome-ignore lint/correctness/useExhaustiveDependencies: a new url starts a new once-guard
	return useMemo((): (() => void) => {
		let notified = false
		return (): void => {
			if (notified) return
			notified = true
			onLoadRef.current?.()
		}
	}, [url])
}
