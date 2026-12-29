import type { ReactNode } from "react"
import "../styles/global.css"

export default function Layout({
	children,
}: {
	children: ReactNode
}): ReactNode {
	return (
		<>
			<a className="skip" href="#content">
				Skip to content
			</a>
			{children}
		</>
	)
}

export const getConfig = async (): Promise<{ render: "static" }> => ({
	render: "static",
})
