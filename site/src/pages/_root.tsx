import type { ReactNode } from "react"

export default function Root({ children }: { children: ReactNode }): ReactNode {
	return (
		<html lang="en">
			<head>
				<meta charSet="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<meta
					name="theme-color"
					content="#ffffff"
					media="(prefers-color-scheme: light)"
				/>
				<meta
					name="theme-color"
					content="#0d0c0b"
					media="(prefers-color-scheme: dark)"
				/>
				<link rel="icon" href="/favicon.ico" sizes="32x32" />
				<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
				<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
				<link
					rel="preload"
					href="/fonts/Geist-core.woff2"
					as="font"
					type="font/woff2"
					crossOrigin=""
				/>
			</head>
			<body>{children}</body>
		</html>
	)
}

export const getConfig = async (): Promise<{ render: "static" }> => ({
	render: "static",
})
