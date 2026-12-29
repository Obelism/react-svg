export class SvgFetchError extends Error {
	status?: number

	constructor(path: string, status?: number, statusText?: string) {
		super(
			status === undefined
				? `react-svg - The response for "${path}" is an html document, not svg markup`
				: `react-svg - Failed to fetch "${path}": ${status} ${statusText}`,
		)
		this.name = "SvgFetchError"
		this.status = status
	}
}

/**
 * A 200 carrying an html document — an SPA fallback or a login page — must not
 * be injected as svg markup. Leading whitespace, a BOM and comments are allowed
 * before the doctype or `<html` tag.
 */
const isHtmlDocument = (body: string): boolean => {
	const start = body
		.replace(/^\uFEFF/, "")
		.replace(/^(?:\s|<!--[\s\S]*?-->|<\?xml[\s\S]*?\?>)*/i, "")
	return /^<!doctype\s+html\b|^<html[\s>/]/i.test(start)
}

/**
 * Throws on a non-2xx response, so an error page is never injected as svg
 * markup.
 */
export const svgFetcher = async (path: string): Promise<string> => {
	const res = await fetch(path)

	if (!res.ok) throw new SvgFetchError(path, res.status, res.statusText)

	const body = await res.text()

	if (isHtmlDocument(body)) throw new SvgFetchError(path)

	return body
}

const TRANSIENT_CLIENT_ERRORS = new Set([408, 429])

/** Most 4xx won't change on retry; network errors, 5xx, 408 and 429 might. */
export const shouldRetrySvgFetch = (error: Error): boolean =>
	!(error instanceof SvgFetchError) ||
	(error.status !== undefined &&
		(error.status >= 500 || TRANSIENT_CLIENT_ERRORS.has(error.status)))
