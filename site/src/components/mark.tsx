import type { ReactNode } from "react"

export function Mark({ size }: { size: number }): ReactNode {
	return (
		<svg
			width={size}
			height={size}
			viewBox="2 2 20 20"
			fill="var(--accent)"
			aria-hidden="true"
		>
			<path d="M10 2h4v20h-4z M2 10h20v4H2z" />
			<circle cx="6" cy="6" r="2.6" />
			<circle cx="18" cy="6" r="2.6" />
			<circle cx="6" cy="18" r="2.6" />
			<circle cx="18" cy="18" r="2.6" />
		</svg>
	)
}
