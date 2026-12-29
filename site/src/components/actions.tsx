import type { ReactNode } from "react"
import { DOCS, GITHUB } from "../site.ts"

export function Actions(): ReactNode {
	return (
		<div className="actions">
			<a className="button" href={DOCS}>
				Get started
			</a>
			<a className="button quiet" href={GITHUB}>
				View on GitHub
			</a>
		</div>
	)
}
