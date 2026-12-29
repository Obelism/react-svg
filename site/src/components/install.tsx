"use client"

import { type ReactNode, useEffect, useState } from "react"

export function Install({
	name,
	className,
}: {
	name: string
	className: string
}): ReactNode {
	const [result, setResult] = useState("")
	useEffect(() => {
		if (!result) {
			return
		}
		const timer = setTimeout(() => setResult(""), 2000)
		return () => clearTimeout(timer)
	}, [result])
	const copy = async (): Promise<void> => {
		try {
			await navigator.clipboard.writeText(`npm install ${name}`)
			setResult("Copied")
		} catch {
			setResult("Failed")
		}
	}
	return (
		<div className={className}>
			<pre>
				<code>
					<span>npm</span> install {name}
				</code>
			</pre>
			<button type="button" onClick={copy}>
				{result || "Copy"}
			</button>
			<p className="visually-hidden" role="status">
				{result}
			</p>
		</div>
	)
}
