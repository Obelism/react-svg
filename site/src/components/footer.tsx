import type { ReactNode } from "react"
import { DOCS, GITHUB, NAME, NPM } from "../site.ts"
import { Actions } from "./actions.tsx"
import styles from "./footer.module.css"
import { Mark } from "./mark.tsx"

export function Closing(): ReactNode {
	return (
		<section className={styles.closing}>
			<div className={styles.lockup}>
				<span className={styles.badge}>
					<Mark size={36} />
				</span>
				<h2>{NAME}</h2>
			</div>
			<Actions />
		</section>
	)
}

export function Footer(): ReactNode {
	return (
		<footer className={styles.footer}>
			<a href="https://obelism.studio">
				<picture>
					<source
						srcSet="/obelism-wordmark-on-dark.svg"
						media="(prefers-color-scheme: dark)"
					/>
					<img
						src="/obelism-wordmark.svg"
						alt="Obelism"
						width="104"
						height="24"
					/>
				</picture>
			</a>
			<nav aria-label="Footer">
				<a href={DOCS}>Docs</a>
				<a href={GITHUB}>GitHub</a>
				<a href={NPM}>npm</a>
			</nav>
		</footer>
	)
}
