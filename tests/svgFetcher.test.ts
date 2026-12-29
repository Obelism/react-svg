import { afterEach, describe, expect, it, vi } from "vitest"

import {
	SvgContentError,
	SvgFetchError,
	shouldRetrySvgFetch,
	svgFetcher,
} from "../src/functions/svgFetcher"

describe("svgFetcher", () => {
	afterEach(() => {
		vi.unstubAllGlobals()
	})

	it("returns the body of a 2xx response", async () => {
		vi.stubGlobal("fetch", async () => new Response("<svg/>"))

		await expect(svgFetcher("/icon.svg")).resolves.toBe("<svg/>")
	})

	it("throws on a non-2xx response instead of returning its body", async () => {
		vi.stubGlobal(
			"fetch",
			async () => new Response("<html>Not found</html>", { status: 404 }),
		)

		await expect(svgFetcher("/icon.svg")).rejects.toMatchObject({
			name: "SvgFetchError",
			status: 404,
		})
	})

	it.each([
		"<!DOCTYPE html><html><body>app</body></html>",
		"<!doctype html>\n<html></html>",
		'  \n\t<html lang="en"></html>',
		"\uFEFF<html></html>",
		"<!-- served by an SPA -->\n<!doctype html><html></html>",
		"<!-- a --><!-- b --><HTML></HTML>",
		'<?xml version="1.0"?><!doctype html>',
	])("refuses an html document: %j", async (body) => {
		vi.stubGlobal("fetch", async () => new Response(body))

		await expect(svgFetcher("/icon.svg")).rejects.toBeInstanceOf(
			SvgContentError,
		)
	})

	it("does not retry a 200 that turned out to be an html document", async () => {
		vi.stubGlobal("fetch", async () => new Response("<!doctype html><html>"))

		const error = await svgFetcher("/icon.svg").catch((e: Error) => e)

		expect(error).toBeInstanceOf(SvgContentError)
		expect(shouldRetrySvgFetch(error as Error)).toBe(false)
	})

	it.each([
		'<path d="M0 0"/>',
		'<svg xmlns="http://www.w3.org/2000/svg"><path/></svg>',
		'<?xml version="1.0"?><svg/>',
		"<!-- note --><svg/>",
	])("keeps serving an svg fragment: %j", async (body) => {
		vi.stubGlobal("fetch", async () => new Response(body))

		await expect(svgFetcher("/icon.svg")).resolves.toBe(body)
	})
})

describe("shouldRetrySvgFetch", () => {
	const httpError = (status: number) =>
		new SvgFetchError("/icon.svg", status, "")

	it.each([400, 403, 404, 410])("does not retry a %i", (status) => {
		expect(shouldRetrySvgFetch(httpError(status))).toBe(false)
	})

	it.each([408, 429, 500, 503])("retries a %i", (status) => {
		expect(shouldRetrySvgFetch(httpError(status))).toBe(true)
	})

	it("retries a network error", () => {
		expect(shouldRetrySvgFetch(new TypeError("Failed to fetch"))).toBe(true)
	})
})
