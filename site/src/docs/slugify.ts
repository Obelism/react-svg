export const slugify = (text: string): string =>
	text
		.toLowerCase()
		.replace(/&#?\w+;/g, "")
		.replace(/[^\p{L}\p{N}\s_-]/gu, "")
		.trim()
		.replace(/\s+/g, "-")

/** Ids for one page: none empty, none twice, none that the page itself has. */
export function uniqueIds(): (wanted: string) => string {
	const used = new Set(["content", "on-this-page"])
	return (wanted: string): string => {
		const base = wanted || "section"
		let id = base
		for (let n = 1; used.has(id); n++) {
			id = `${base}-${n}`
		}
		used.add(id)
		return id
	}
}
