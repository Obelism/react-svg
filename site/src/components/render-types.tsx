import { SvgProvider } from "@obelism/react-svg"
import type { ReactNode } from "react"
import { linkedConfig, Svg } from "../svg-config.ts"
import styles from "./render-types.module.css"

const PLACES = [1, 2, 3, 4, 5, 6]

const TYPES = [
	{
		type: "link",
		note: "The default",
		text: "One copy in the page. Takes the text colour.",
	},
	{
		type: "inline",
		note: "A copy per place",
		text: "Every part can be styled.",
	},
	{ type: "external", note: "An <img>", text: "A lazy loaded image." },
] as const

export function RenderTypes(): ReactNode {
	return (
		<section className={`tile ${styles.types}`}>
			<h2>Three render types</h2>
			<SvgProvider config={linkedConfig}>
				<div>
					<ul className={styles.legend}>
						<li>
							<span className={styles.markupKey} />
							Markup in the page
						</li>
						<li>
							<span className={styles.pointsKey} />
							Points to that markup
						</li>
						<li>
							<span className={styles.imageKey} />
							An image
						</li>
					</ul>
					{TYPES.map(({ type, note, text }) => (
						<div key={type} className={`${styles.row} ${styles[type]}`}>
							<div className={styles.name}>
								<code>{`type="${type}"`}</code>
								<span>{note}</span>
							</div>
							<div className={styles.places} aria-hidden="true">
								<div className={styles.slot}>
									{type === "link" && (
										<span className={styles.markup}>
											<Svg svg="bag" type="inline" />
										</span>
									)}
								</div>
								{PLACES.map((place) => (
									<span key={place} className={styles.place}>
										<Svg svg="bag" type={type} />
									</span>
								))}
							</div>
							<p>{text}</p>
						</div>
					))}
				</div>
			</SvgProvider>
		</section>
	)
}
