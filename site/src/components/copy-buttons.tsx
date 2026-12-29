"use client"

import { type ReactNode, useEffect, useState } from "react"

/** The buttons are in HTML made at build: one listener serves them all. */
export function CopyButtons(): ReactNode {
	const [message, setMessage] = useState("")
	useEffect(() => {
		let timer: ReturnType<typeof setTimeout>
		const reset = (): void => {
			for (const each of document.querySelectorAll("button[data-copy]")) {
				each.textContent = "Copy"
			}
			setMessage("")
		}
		const copy = async (event: MouseEvent): Promise<void> => {
			const button = (event.target as Element).closest("button[data-copy]")
			const code = button?.closest("figure")?.querySelector("code")
			if (!button || !code) {
				return
			}
			let result = "Copied"
			try {
				await navigator.clipboard.writeText(code.textContent ?? "")
			} catch {
				result = "Failed"
			}
			button.textContent = result
			setMessage(result)
			clearTimeout(timer)
			timer = setTimeout(reset, 2000)
		}
		document.addEventListener("click", copy)
		return () => {
			clearTimeout(timer)
			document.removeEventListener("click", copy)
		}
	}, [])
	return (
		<p className="visually-hidden" role="status">
			{message}
		</p>
	)
}
