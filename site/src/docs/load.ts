import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"

export type DocSource = {
	slug: string
	title: string
	seoTitle: string
	description: string
	order: number
	body: string
}

const KEYS = ["title", "seoTitle", "description", "order"] as const

export function parseDoc(slug: string, source: string): DocSource {
	const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source)
	if (!match) {
		throw new Error(`${slug}.md has no frontmatter`)
	}
	const fields = new Map(
		match[1].split("\n").map((line): [string, string] => {
			const at = line.indexOf(":")
			const value = line.slice(at + 1).trim()
			return [line.slice(0, at).trim(), value.replace(/^"(.*)"$/, "$1")]
		}),
	)
	const [title, seoTitle, description, order] = KEYS.map((key) => {
		const value = fields.get(key)
		if (!value) {
			throw new Error(`${slug}.md has no ${key}`)
		}
		return value
	})
	if (!Number.isInteger(Number(order))) {
		throw new Error(`${slug}.md: order is not a whole number`)
	}
	return {
		slug,
		title,
		seoTitle,
		description,
		order: Number(order),
		body: match[2].trim(),
	}
}

export async function loadDocs(folder: string): Promise<DocSource[]> {
	const files = (await readdir(folder)).filter((file) => file.endsWith(".md"))
	const docs = await Promise.all(
		files.map(async (file) =>
			parseDoc(file.slice(0, -3), await readFile(join(folder, file), "utf8")),
		),
	)
	return docs.sort((a, b) => a.order - b.order)
}
