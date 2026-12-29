import { Marked, Renderer, type Tokens } from "marked"
import type { HighlighterCore } from "shiki/core"
import { THEME } from "../highlight.ts"
import { slugify, uniqueIds } from "./slugify.ts"

export type Heading = { id: string; text: string; depth: number }
export type Rendered = { html: string; headings: Heading[] }

const escapeHtml = (text: string): string =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;")

// The four dots of a note, the dotted obelus of a warning
const dot = (x: number, y: number): string =>
	`<circle cx="${x}" cy="${y}" r="1.6"/>`
const NOTES = {
	note: {
		label: "Note",
		mark: dot(12, 7) + dot(12, 17) + dot(7, 12) + dot(17, 12),
	},
	warning: {
		label: "Watch out",
		mark: `${dot(12, 8)}${dot(12, 16)}<path d="M6 11.25H18V12.75H6Z"/>`,
	},
}
const ALERT = /^\[!(NOTE|WARNING)\][ \t]*(?:\n|$)/i

/** `info` is the fence line: a language and an optional `title="…"`. */
function renderCode(
	shiki: HighlighterCore,
	code: string,
	info: string,
): string {
	const lang = info.split(" ")[0] || "text"
	const title = /title="([^"]+)"/.exec(info)?.[1]
	const label = escapeHtml(title ?? (lang === "sh" ? "Terminal" : lang))
	const html = shiki.codeToHtml(code.trimEnd(), { lang, theme: THEME.name })
	return `<figure class="code"><figcaption><span title="${label}"><bdi>${label}</bdi></span><button type="button" data-copy aria-label="Copy ${label}">Copy</button></figcaption>${html}</figure>\n`
}

export function renderMarkdown(body: string, shiki: HighlighterCore): Rendered {
	const headings: Heading[] = []
	const unique = uniqueIds()
	const marked = new Marked({
		renderer: {
			code({ text, lang = "" }: Tokens.Code): string {
				return renderCode(shiki, text, lang)
			},
			blockquote({ tokens }: Tokens.Blockquote): string | false {
				const [first, ...rest] = tokens
				const alert = first?.type === "paragraph" && ALERT.exec(first.raw)
				if (!alert) {
					return false
				}
				const kind = alert[1].toLowerCase() as keyof typeof NOTES
				const { label, mark } = NOTES[kind]
				const text = this.parser
					.parseInline((first as Tokens.Paragraph).tokens)
					.replace(/^\[!\w+\]\s*(<br>)?\s*/, "")
				const inner = `${text && `<p>${text}</p>\n`}${this.parser.parse(rest)}`
				return `<div class="note" data-kind="${kind}" role="note"><p class="note-label"><svg viewBox="0 0 24 24" aria-hidden="true">${mark}</svg>${label}</p>${inner}</div>\n`
			},
			// Wide tables scroll on their own, by keyboard too
			table(token: Tokens.Table): string {
				const name = headings.at(-1)?.text
				const label = name ? `Table: ${name}` : "Table"
				return `<div class="table" role="region" aria-label="${label}" tabindex="0">${Renderer.prototype.table.call(this, token)}</div>\n`
			},
			heading({ tokens, depth }: Tokens.Heading): string {
				const inner = this.parser.parseInline(tokens)
				const text = escapeHtml(
					this.parser.parseInline(tokens, this.parser.textRenderer),
				)
				const id = unique(slugify(text))
				if (depth < 4) {
					headings.push({ id, text, depth })
				}
				// A link can not hold another
				const linked = inner.includes("<a ")
					? inner
					: `<a href="#${id}">${inner}</a>`
				return `<h${depth} id="${id}">${linked}</h${depth}>\n`
			},
		},
	})
	const html = marked.parse(body, { async: false })
	return { html, headings }
}
