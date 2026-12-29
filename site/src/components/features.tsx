import samples from "virtual:code-samples"
import type { ReactNode } from "react"
import { svgMap } from "../svg-map.ts"
import styles from "./features.module.css"

export function TypedNames(): ReactNode {
	return (
		<div className="pair">
			<section className={`tile ${styles.half}`}>
				<div
					className={styles.complete}
					role="img"
					aria-label={`Autocomplete for the svg prop lists ${Object.keys(svgMap).join(", ")}.`}
				>
					<code className={styles.input}>
						{'<Svg svg="'}
						<span />
						{'" />'}
					</code>
					<div className={styles.options}>
						{Object.keys(svgMap).map((key) => (
							<code key={key}>{key}</code>
						))}
					</div>
				</div>
				<div className={styles.words}>
					<h2>Typed names</h2>
					<p>A misspelled name is a type error.</p>
				</div>
			</section>
			<div className={styles.code}>
				<figure>
					<figcaption>src/svg-config.ts</figcaption>
					{/* biome-ignore lint/security/noDangerouslySetInnerHtml: highlighted at build from our own strings */}
					<div dangerouslySetInnerHTML={{ __html: samples.config }} />
				</figure>
				<hr />
				<figure>
					<figcaption>src/app/page.tsx</figcaption>
					{/* biome-ignore lint/security/noDangerouslySetInnerHtml: highlighted at build from our own strings */}
					<div dangerouslySetInnerHTML={{ __html: samples.page }} />
				</figure>
			</div>
		</div>
	)
}

export function FromFolder(): ReactNode {
	return (
		<section className={`tile ${styles.half}`}>
			<div className={styles.stack}>
				<pre className={styles.command}>
					<code>
						npx @obelism/react-svg generate public/svgs --out src/svg-map.ts
					</code>
				</pre>
				<ul className={styles.files}>
					{Object.entries(svgMap).map(([key, { width, height }]) => (
						<li key={key}>
							<code>{key}.svg</code>
							<span aria-hidden="true" />
							<code>{`"${key}": { width: ${width}, height: ${height} }`}</code>
						</li>
					))}
				</ul>
			</div>
			<div className={styles.words}>
				<h2>Generated from a folder</h2>
				<p>
					Use <span className="keep">--check</span> in CI.
				</p>
			</div>
		</section>
	)
}

const STEPS = [
	["The HTML arrives", '<use href="/svgs/bag.svg#icon">'],
	["The icon shows", "GET /svgs/bag.svg"],
	["React hydrates", "No fetch from JavaScript"],
] as const

export function NoWait(): ReactNode {
	return (
		<section className={`tile ${styles.half}`}>
			<ol className={styles.steps}>
				{STEPS.map(([title, detail]) => (
					<li key={title}>
						<span>{title}</span>
						<code>{detail}</code>
					</li>
				))}
			</ol>
			<div className={styles.words}>
				<h2>No wait for hydration</h2>
				<p>
					With <span className="keep">--direct</span>. Works in Next.js and
					Waku.
				</p>
			</div>
		</section>
	)
}
