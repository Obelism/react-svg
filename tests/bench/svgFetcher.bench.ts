// @vitest-environment node
import { describe, test } from "vitest"

import { isHtmlDocument, svgFetcher } from "../../src/functions/svgFetcher"
import { report } from "./report"

/**
 * `svgFetcher` runs per fetched svg; `isHtmlDocument` is its only pass over
 * the whole body, so a full-body scan there taxes every load.
 */

const D =
	"M12 2c5.5 0 10 4.5 10 10s-4.5 10-10 10S2 17.5 2 12 6.5 2 12 2zm0 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"

const path = (i: number): string =>
	`<path d="${D}" fill="#${((i * 17) % 256).toString(16).padStart(2, "0")}3a${i % 10}f" transform="translate(${i * 2} ${i})"/>`

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${Array.from({ length: 14 }, (_, i) => path(i)).join("")}</svg>`

const large = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">${Array.from({ length: 1500 }, (_, i) => path(i)).join("")}</svg>`

const withComment = `<!-- designed in Figma, exported 2026 -->\n${large}`

const bytes = (text: string): number => Buffer.byteLength(text)

describe("isHtmlDocument", () => {
	test("fixtures", { timeout: 600_000 }, async ({ bench }) => {
		await report(
			bench("icon body", { time: 2000 }, () => isHtmlDocument(icon)),
			bytes(icon),
		)
		await report(
			bench("large body", { time: 2000 }, () => isHtmlDocument(large)),
			bytes(large),
		)
		await report(
			bench("large body behind comments", { time: 2000 }, () =>
				isHtmlDocument(withComment),
			),
			bytes(withComment),
		)
	})
})

describe("svgFetcher", () => {
	const stub = (body: string): void => {
		globalThis.fetch = (async () => new Response(body)) as typeof fetch
	}

	test("fixtures", { timeout: 600_000 }, async ({ bench }) => {
		await report(
			bench("icon body", { time: 2000 }, async () => {
				stub(icon)
				await svgFetcher("/icons/x.svg")
			}),
			bytes(icon),
		)
		await report(
			bench("large body", { time: 2000 }, async () => {
				stub(large)
				await svgFetcher("/icons/x.svg")
			}),
			bytes(large),
		)
	})
})
