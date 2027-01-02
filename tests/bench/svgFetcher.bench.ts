// @vitest-environment node
import { describe, test } from "vitest"

import { svgFetcher } from "../../src/functions/svgFetcher"
import { bytes, paths } from "./fixtures"
import { report } from "./report"

/**
 * A guard on the per-fetch path. Nothing here was optimised: the html check
 * reads only the body's prefix — its patterns are anchored, so they fail at
 * the first byte of a real svg — and the remaining cost is undici's response
 * handling. If a change makes this bench move, it moved the fetch path.
 */

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${paths(14)}</svg>`

const large = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">${paths(1500)}</svg>`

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
