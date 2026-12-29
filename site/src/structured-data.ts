import {
	DESCRIPTION,
	DOCS,
	docPath,
	GITHUB,
	NAME,
	NPM,
	ORIGIN,
	PACKAGE,
} from "./site.ts"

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

export const docData = (doc: {
	slug: string
	title: string
	description: string
}): object => {
	const url = `${ORIGIN}${docPath(doc.slug)}`
	return {
		"@context": "https://schema.org",
		"@graph": [
			organization,
			{
				"@type": "TechArticle",
				"@id": `${url}#article`,
				headline: doc.title,
				description: doc.description,
				url,
				inLanguage: "en",
				image: `${ORIGIN}/og.png`,
				about: { "@id": `${ORIGIN}/#software` },
				author: publisher,
				publisher,
			},
			{
				"@type": "BreadcrumbList",
				itemListElement: [
					[NAME, `${ORIGIN}/`],
					["Docs", `${ORIGIN}${DOCS}`],
					[doc.title, url],
				].map(([name, item], index) => ({
					"@type": "ListItem",
					position: index + 1,
					name,
					item,
				})),
			},
		],
	}
}
