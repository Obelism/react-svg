import type { ReactNode } from "react"
import { Footer } from "../components/footer.tsx"
import { Meta } from "../components/meta.tsx"
import { NAME } from "../site.ts"

export default function NotFoundPage(): ReactNode {
	return (
		<div className="shell">
			<Meta
				title={`Page not found · ${NAME}`}
				description="There is no page at this address."
			/>
			<main id="content" tabIndex={-1}>
				<div className="tile missing">
					<h1>Page not found.</h1>
					<p>There is no page at this address.</p>
					<a className="button" href="/">
						Go to the start
					</a>
				</div>
			</main>
			<Footer />
		</div>
	)
}

export const getConfig = async (): Promise<{ render: "static" }> => ({
	render: "static",
})
