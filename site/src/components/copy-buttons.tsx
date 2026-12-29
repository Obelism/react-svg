"use client"

import { type ReactNode, useEffect, useState } from "react"

function setText(button: Element, text: string): void {
	const label = button.getAttribute("aria-label") ?? ""
	button.textContent = text
	button.setAttribute("aria-label", label.replace(/^\w+/, text))
}

/** The buttons are in HTML made at build: one listener serves them all. */
export function CopyButtons(): ReactNode {
	const [message, setMessage] = useState("")
	useEffect(() => {
		let timer: ReturnType<typeof setTimeout>
		const reset = (): void => {
			for (const each of document.querySelectorAll("button[data-copy]")) {
				setText(each, "Copy")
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
			setText(button, result)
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
