export class SvgFetchError extends Error {
	status: number

	constructor(path: string, status: number, statusText: string) {
		super(`react-svg - Failed to fetch "${path}": ${status} ${statusText}`)
		this.name = "SvgFetchError"
		this.status = status
	}
}

/** A 2xx response that carried an html document instead of svg markup. */
export class SvgContentError extends Error {
	constructor(path: string) {
		super(
			`react-svg - The response for "${path}" is an html document, not svg markup`,
		)
		this.name = "SvgContentError"
	}
}

export const isHtmlDocument = (body: string): boolean => {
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

	if (isHtmlDocument(body)) throw new SvgContentError(path)

	return body
}

const TRANSIENT_CLIENT_ERRORS = new Set([408, 429])

/** Most 4xx won't change on retry; network errors, 5xx, 408 and 429 might. */
export const shouldRetrySvgFetch = (error: Error): boolean =>
	error instanceof SvgContentError
		? false
		: !(error instanceof SvgFetchError) ||
			error.status >= 500 ||
			TRANSIENT_CLIENT_ERRORS.has(error.status)
