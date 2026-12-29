import docs from "virtual:docs"
import type { ReactNode } from "react"
import type { PageProps } from "waku/router"
import { CopyButtons } from "../../components/copy-buttons.tsx"
import styles from "../../components/docs.module.css"
import { Footer } from "../../components/footer.tsx"
import { Mark } from "../../components/mark.tsx"
import { Meta } from "../../components/meta.tsx"
import { GITHUB, NAME, ORIGIN } from "../../site.ts"
import { docData } from "../../structured-data.ts"

function DocsList({ current }: { current: string }): ReactNode {
	return (
		<ul>
			{docs.map((doc) => (
				<li key={doc.slug}>
					<a
						href={`/docs/${doc.slug}`}
						aria-current={doc.slug === current ? "page" : undefined}
					>
						{doc.title}
					</a>
				</li>
			))}
		</ul>
	)
}

export default function DocPage({
	params: { slug },
}: PageProps<"/docs/[slug]">): ReactNode {
	const at = docs.findIndex((doc) => doc.slug === slug)
	const doc = docs[at]
	if (!doc) {
		return null
	}
	const previous = docs[at - 1]
	const next = docs[at + 1]
	const path = `/docs/${slug}`
	return (
		<div className="shell">
			<Meta
				title={`${doc.seoTitle} · ${NAME}`}
				description={doc.description}
				path={path}
				type="article"
			/>
			<link rel="alternate" type="text/markdown" href={`${ORIGIN}${path}.md`} />
			<link
				rel="preload"
				href="/fonts/GeistSerif-core.woff2"
				as="font"
				type="font/woff2"
				crossOrigin=""
			/>
			<script
				type="application/ld+json"
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD of our own frontmatter
				dangerouslySetInnerHTML={{
					__html: JSON.stringify(docData(doc)).replaceAll("<", "\\u003c"),
				}}
			/>
			<header className={styles.header}>
				<a className={styles.home} href="/">
					<Mark size={24} />
					{NAME}
				</a>
				<nav aria-label="Main">
					<a href="/docs/getting-started" aria-current="true">
						Docs
					</a>
					<a href={GITHUB}>GitHub</a>
				</nav>
			</header>
			<div className={styles.layout}>
				<nav className={styles.sidebar} aria-label="Docs">
					<DocsList current={slug} />
				</nav>
				<details className={styles.menu}>
					<summary>
						{doc.title}
						<span>All docs</span>
					</summary>
					<nav aria-label="Docs">
						<DocsList current={slug} />
					</nav>
				</details>
				<div className={styles.page}>
					<main id="content" tabIndex={-1} className={styles.article}>
						<div className={styles.intro}>
							<h1>{doc.title}</h1>
							<p>{doc.description}</p>
						</div>
						<div
							className={styles.prose}
							// biome-ignore lint/security/noDangerouslySetInnerHtml: our markdown, rendered at build
							dangerouslySetInnerHTML={{ __html: doc.html }}
						/>
						<nav className={styles.pager} aria-label="Previous and next">
							{previous && (
								<a href={`/docs/${previous.slug}`} rel="prev">
									<span>Previous</span>
									{previous.title}
								</a>
							)}
							{next && (
								<a href={`/docs/${next.slug}`} rel="next">
									<span>Next</span>
									{next.title}
								</a>
							)}
						</nav>
					</main>
					{doc.headings.length > 0 && (
						<nav className={styles.toc} aria-labelledby="on-this-page">
							<p id="on-this-page">On this page</p>
							<ul>
								{doc.headings.map((heading) => (
									<li key={heading.id} data-depth={heading.depth}>
										<a
											href={`#${heading.id}`}
											// biome-ignore lint/security/noDangerouslySetInnerHtml: escaped by marked
											dangerouslySetInnerHTML={{ __html: heading.text }}
										/>
									</li>
								))}
							</ul>
						</nav>
					)}
				</div>
			</div>
			<CopyButtons />
			<Footer />
		</div>
	)
}

export const getConfig = async (): Promise<{
	render: "static"
	staticPaths: string[]
}> => ({
	render: "static",
	staticPaths: docs.map((doc) => doc.slug),
})
