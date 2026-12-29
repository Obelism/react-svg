// https://schema.org as JSON-LD
import { DESCRIPTION, GITHUB, NAME, NPM, ORIGIN, PACKAGE } from "./site.ts"

const organization = {
	"@type": "Organization",
	"@id": "https://obelism.studio/#organization",
	name: "Obelism",
	url: "https://obelism.studio",
	sameAs: "https://github.com/Obelism",
}
const publisher = { "@id": organization["@id"] }

export const homeData: object = {
	"@context": "https://schema.org",
	"@graph": [
		organization,
		{
			"@type": "WebSite",
			"@id": `${ORIGIN}/#website`,
			name: NAME,
			url: `${ORIGIN}/`,
			description: DESCRIPTION,
			publisher,
		},
		{
			"@type": "SoftwareSourceCode",
			"@id": `${ORIGIN}/#software`,
			name: NAME,
			alternateName: PACKAGE,
			url: `${ORIGIN}/`,
			description: DESCRIPTION,
			codeRepository: GITHUB,
			programmingLanguage: "TypeScript",
			runtimePlatform: "React",
			license: "https://opensource.org/license/mit",
			sameAs: NPM,
			author: publisher,
		},
	],
}
