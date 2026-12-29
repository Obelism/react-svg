import type { ReactNode } from "react"
import { FromFolder, NoWait, TypedNames } from "../components/features.tsx"
import { Closing, Footer } from "../components/footer.tsx"
import { Hero } from "../components/hero.tsx"
import { Meta } from "../components/meta.tsx"
import { Limits, Questions } from "../components/questions.tsx"
import { RenderTypes } from "../components/render-types.tsx"
import { DESCRIPTION, TITLE } from "../site.ts"
import { homeData } from "../structured-data.ts"
import { config, SvgProvider } from "../svg-config.ts"

export default function HomePage(): ReactNode {
	return (
		<div className="shell">
			<Meta title={TITLE} description={DESCRIPTION} path="/" />
			<script
				type="application/ld+json"
				// biome-ignore lint/security/noDangerouslySetInnerHtml: constant JSON-LD
				dangerouslySetInnerHTML={{ __html: JSON.stringify(homeData) }}
			/>
			<SvgProvider config={config}>
				<main id="content" tabIndex={-1}>
					<Hero />
					<RenderTypes />
					<TypedNames />
					<div className="pair">
						<FromFolder />
						<NoWait />
					</div>
					<Questions />
					<Limits />
					<Closing />
				</main>
			</SvgProvider>
			<Footer />
		</div>
	)
}

export const getConfig = async (): Promise<{ render: "static" }> => ({
	render: "static",
})
