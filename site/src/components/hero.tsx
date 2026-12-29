import type { ReactNode } from "react"
import { DOCS, GITHUB, NAME, PACKAGE } from "../site.ts"
import { Svg } from "../svg-config.ts"
import { Actions } from "./actions.tsx"
import { Drawing } from "./drawing.tsx"
import styles from "./hero.module.css"
import { Install } from "./install.tsx"
import { Mark } from "./mark.tsx"

function Card({
	name,
	caption,
	children,
}: {
	name: string
	caption?: boolean
	children: ReactNode
}): ReactNode {
	return (
		<>
			<div className={`${styles.card} ${styles[name]}`}>{children}</div>
			{caption && (
				<code className={`${styles.caption} ${styles[`${name}Caption`]}`}>
					{'<Svg svg="bag" />'}
				</code>
			)}
		</>
	)
}

export function Hero(): ReactNode {
	return (
		<section className={styles.hero}>
			<div className={styles.intro}>
				<nav aria-label="Main" className={styles.nav}>
					<a className={styles.home} href="/" aria-label={`${NAME} home`}>
						<Mark size={28} />
					</a>
					<a href={DOCS}>Docs</a>
					<a href={GITHUB}>GitHub</a>
				</nav>
				<div className={styles.words}>
					<p className={styles.chip}>{NAME}</p>
					<h1>SVG icons in React</h1>
					<p className={styles.line}>Keep SVGs as files. Show them by name.</p>
					<Actions />
					<p className={styles.size}>4.9 kB gzipped. React 17 and up.</p>
				</div>
			</div>
			<div className={styles.visual}>
				<div
					className={styles.picture}
					role="img"
					aria-label="The file public/svgs/bag.svg, shown by name in a bag summary, a button, an empty state and an order status."
				>
					<Drawing />
					<code className={styles.file}>public/svgs/bag.svg</code>
					<div className={styles.stage}>
						<Card name="summary" caption>
							<Svg svg="bag" />
							<span className={styles.title}>Your bag</span>
							<span className={styles.meta}>2 items</span>
						</Card>
						<Card name="add" caption>
							<span className={styles.pretend}>
								<Svg svg="bag" />
								Add to bag
							</span>
						</Card>
						<Card name="empty" caption>
							<Svg svg="bag" />
							<span>Nothing in here yet</span>
						</Card>
						<Card name="ready" caption>
							<Svg svg="bag" />
							<span className={styles.title}>Ready to collect</span>
							<span className={styles.meta}>Order 1042</span>
						</Card>
					</div>
				</div>
				<Install name={PACKAGE} className={styles.install} />
			</div>
		</section>
	)
}
