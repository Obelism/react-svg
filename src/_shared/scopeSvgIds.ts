/** A short, stable base36 hash of a url, used to scope that file's ids. */
const hashUrl = (url: string): string => {
	let hash = 2166136261
	for (let i = 0; i < url.length; i++) {
		hash ^= url.charCodeAt(i)
		hash = Math.imul(hash, 16777619)
	}
	return (hash >>> 0).toString(36)
}

const ID_ATTR = /(?<![\w-])id\s*=\s*["']([^"']+)["']/g
const URL_REF = /url\(\s*(?:["']|&quot;)?#([^"')&;\s]+)/g
const HREF_REF = /(?:href|xlink:href)\s*=\s*["']#([^"']+)["']/g
const ARIA_REF = /\b(?:aria-labelledby|aria-describedby)\s*=\s*"([^"]*)"/g
const SMIL_REF =
	/\b(?:begin|end)\s*=\s*["'][^"']*?([^\s"';]+)\.(?:click|begin|end|repeat)/g

const declaredIds = (markup: string) => {
	const ids = new Set<string>()
	for (const match of markup.matchAll(ID_ATTR)) ids.add(match[1] as string)
	return ids
}

/**
 * Renames only those ids a file declares *and* references, to
 * `_<hash(url)>-<id>`. Unreferenced ids are left as they are: consumers target
 * them from CSS or JS when the svg is inlined. Class names are not scoped.
 */
export const scopeSvgIds = (markup: string, url: string): string => {
	const declared = declaredIds(markup)
	if (declared.size === 0) return markup

	const referenced = new Set<string>()
	for (const match of markup.matchAll(URL_REF))
		referenced.add(match[1] as string)
	for (const match of markup.matchAll(HREF_REF))
		referenced.add(match[1] as string)
	for (const match of markup.matchAll(ARIA_REF)) {
		for (const token of (match[1] as string).split(/\s+/))
			if (token) referenced.add(token)
	}
	for (const match of markup.matchAll(SMIL_REF))
		referenced.add(match[1] as string)
	for (const match of markup.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
		for (const id of (match[1] as string).matchAll(/#([A-Za-z_][\w-]*)/g))
			referenced.add(id[1] as string)
	}

	const toScope = [...declared].filter((id) => referenced.has(id))
	if (toScope.length === 0) return markup

	const prefix = `_${hashUrl(url)}-`
	const rename = new Map(
		toScope
			.filter((id) => !id.startsWith(prefix))
			.map((id) => [id, `${prefix}${id}`]),
	)
	const renamed = (id: string) => rename.get(id) ?? id

	const scopeAttrs = (source: string) =>
		source
			.replace(ID_ATTR, (whole, id: string) =>
				renamed(id) === id
					? whole
					: whole.replace(`"${id}"`, `"${renamed(id)}"`),
			)
			.replace(/\bid\s*=\s*'([^']+)'/g, (whole, id: string) =>
				renamed(id) === id
					? whole
					: whole.replace(`'${id}'`, `'${renamed(id)}'`),
			)
			.replace(URL_REF, (whole, id: string) =>
				renamed(id) === id ? whole : whole.replace(`#${id}`, `#${renamed(id)}`),
			)
			.replace(HREF_REF, (whole, id: string) =>
				renamed(id) === id ? whole : whole.replace(`#${id}`, `#${renamed(id)}`),
			)
			.replace(ARIA_REF, (whole, value: string) => {
				const tokens = value
					.split(/(\s+)/)
					.map((token) => renamed(token))
					.join("")
				return tokens === value
					? whole
					: whole.replace(`"${value}"`, `"${tokens}"`)
			})
			.replace(SMIL_REF, (whole, id: string) =>
				renamed(id) === id ? whole : whole.replace(`${id}.`, `${renamed(id)}.`),
			)

	const scopeStyle = (style: string) =>
		style.replace(/#([A-Za-z_][\w-]*)/g, (whole, id: string) =>
			renamed(id) === id ? whole : `#${renamed(id)}`,
		)

	const out = scopeAttrs(markup)
	return out.replace(
		/<style([^>]*)>([\s\S]*?)<\/style>/gi,
		(_, attrs: string, style: string) =>
			`<style${attrs}>${scopeStyle(style)}</style>`,
	)
}
