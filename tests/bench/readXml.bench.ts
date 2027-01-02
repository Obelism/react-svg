// @vitest-environment node
import { describe, test } from "vitest"

import { parseDimensions } from "../../src/cli/parseDimensions"
import { planDirectSvg } from "../../src/cli/planDirectSvg"
import { readXml } from "../../src/cli/readXml"
import { bytes, paths } from "./fixtures"
import { report } from "./report"

/**
 * The generator parses every svg in a folder: this is its per-file cost at
 * thousands of files. The gains quoted in the CHANGELOG were measured against
 * the base commit of the PR that added this file — check that commit out and
 * run this bench there to reproduce the before figures.
 */

const file = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g id="Layer_1" fill="none">${paths(30)}</g></svg>`

describe("cli per-file parsing", () => {
	test("fixtures", { timeout: 600_000 }, async ({ bench }) => {
		await report(
			bench("readXml", { time: 2000 }, () => readXml(file)),
			bytes(file),
		)
		await report(
			bench("parseDimensions", { time: 2000 }, () => parseDimensions(file)),
			bytes(file),
		)
		await report(
			bench("planDirectSvg", { time: 2000 }, () => planDirectSvg(file)),
			bytes(file),
		)
	})
})
