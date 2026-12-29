import type { ReactNode } from "react"
import { NAME, ORIGIN } from "../site.ts"

export function Meta({
	title,
	description,
	path,
	type = "website",
}: {
	title: string
	description: string
	/** Left out for a page that has no address of its own. */
	path?: string
	type?: "website" | "article"
}): ReactNode {
	const url = path && ORIGIN + path
	return (
		<>
			<title>{title}</title>
			<meta name="description" content={description} />
			{url ? (
				<>
					<link rel="canonical" href={url} />
					<meta property="og:title" content={title} />
					<meta property="og:description" content={description} />
					<meta property="og:type" content={type} />
					<meta property="og:site_name" content={NAME} />
					<meta property="og:url" content={url} />
					<meta property="og:image" content={`${ORIGIN}/og.png`} />
					<meta property="og:image:width" content="1200" />
					<meta property="og:image:height" content="630" />
					<meta
						property="og:image:alt"
						content="React SVG: SVG icons in React"
					/>
					<meta name="twitter:card" content="summary_large_image" />
				</>
			) : (
				<meta name="robots" content="noindex" />
			)}
		</>
	)
}
