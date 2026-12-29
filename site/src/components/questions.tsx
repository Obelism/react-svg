import type { ReactNode } from "react"
import styles from "./questions.module.css"

const QUESTIONS: [string, ReactNode][] = [
	[
		"How is this different from SVGR?",
		<>
			<a href="/docs/svgr">SVGR</a> makes components. This keeps the files, with
			no build plugin.
		</>,
	],
	[
		"Does it work with Next.js?",
		<>
			Yes, also in <a href="/docs/nextjs">server components</a>.
		</>,
	],
	[
		"Can I change the colour of an SVG?",
		<>
			Yes, with{" "}
			<a href="/docs/styling">
				<code>currentColor</code>
			</a>
			. Not for external, which is an image.
		</>,
	],
	[
		"Is it an SVG sprite?",
		<>
			Only if you <a href="/docs/sprites">group them</a>. By default each SVG
			keeps its own file.
		</>,
	],
	[
		"Is this the react-svg package?",
		<>
			No, this is <code>@obelism/react-svg</code>.
		</>,
	],
]

const LIMITS: [string, ReactNode][] = [
	[
		"Trusted files only",
		<>
			Link and inline can put the file’s{" "}
			<a href="/docs/security">markup in your page</a>.
		</>,
	],
	["Small sets", "For a handful of icons, components are fine."],
	[
		"Gradients and masks",
		<>
			Files with these skip{" "}
			<a href="/docs/direct-references" className="keep">
				--direct
			</a>
			, as Safari can’t show them.
		</>,
	],
]

export function Questions(): ReactNode {
	return (
		<section className={`tile ${styles.questions}`}>
			<h2>Questions</h2>
			<div>
				{QUESTIONS.map(([question, answer]) => (
					<div key={question} className={styles.question}>
						<h3>{question}</h3>
						<p>{answer}</p>
					</div>
				))}
			</div>
		</section>
	)
}

export function Limits(): ReactNode {
	return (
		<section className={`tile ${styles.limits}`}>
			<h2>Limits</h2>
			<div>
				{LIMITS.map(([title, text]) => (
					<div key={title}>
						<h3>{title}</h3>
						<p>{text}</p>
					</div>
				))}
			</div>
		</section>
	)
}
