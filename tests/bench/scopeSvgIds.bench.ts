// @vitest-environment node
import { describe, test } from "vitest"

import { scopeSvgIds } from "../../src/_shared/scopeSvgIds"
import { bytes, paths } from "./fixtures"
import { report } from "./report"

/**
 * Throughput of the id scoper over realistic file shapes. It runs once per
 * fetched svg on the main thread, so its cost is page-load jank.
 *
 * The gains quoted in the CHANGELOG were measured on this machine against the
 * base commit of the PR that added this file: check that commit out, copy the
 * bench in, and run `npx vitest bench --run` to reproduce the before figures.
 * For scale: the collect pass alone scans the 232KB illustration at ~1.26
 * GB/s, and a rename needs two passes, so ~630µs of its ~700µs is scanning
 * that cannot go away without changing what the function does.
 */

/** The common icon: paths only, nothing to rename. */
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${paths(14)}</svg>`

/** An icon that declares ids and references them: the full two-pass rename. */
const iconWithIds = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs><linearGradient id="a"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#f0a"/></linearGradient><linearGradient id="b"><stop offset="0" stop-color="url(#a)"/></linearGradient></defs><style>.k{fill:url(#a)} #b{opacity:.5}</style><title id="t">Arrow</title><rect fill="url(#a)" x="0" y="0" width="4" height="4"/><rect stroke="url(#b)" x="6" y="0" width="4" height="4"/><use href="#a" xlink:href="#b"/><g aria-labelledby="t">${paths(8)}</g></svg>`

/** A Figma-style export: hundreds of declared ids, not one reference. */
const figmaExport = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${Array.from(
	{ length: 300 },
	(_, i) => `<g id="Layer_${i}">${paths(1)}</g>`,
).join("")}</svg>`

/** A large illustration: paths dominate, ids and references throughout. */
const illustration = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><defs>${Array.from(
	{ length: 10 },
	(_, i) =>
		`<linearGradient id="grad${i}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#${i}0f"/></linearGradient>`,
).join(
	"",
)}</defs><style>.k{fill:url(#grad3)} #grad7{opacity:.5}</style>${Array.from(
	{ length: 40 },
	(_, i) =>
		`<rect x="${i * 3}" y="${i * 2}" width="12" height="8" fill="url(#grad${i % 10})"/>`,
).join("")}${paths(1500)}</svg>`

/** A sprite file: many ids, no references. */
const spriteFile = `<svg xmlns="http://www.w3.org/2000/svg">${Array.from(
	{ length: 350 },
	(_, i) => `<g id="i${i}">${paths(2)}</g>`,
).join("")}</svg>`

describe("scopeSvgIds", () => {
	test("fixtures", { timeout: 600_000 }, async ({ bench }) => {
		await report(
			bench("icon, no ids", { time: 2000 }, () =>
				scopeSvgIds(icon, "/icons/arrow.svg"),
			),
			bytes(icon),
		)
		await report(
			bench("icon with ids and refs", { time: 2000 }, () =>
				scopeSvgIds(iconWithIds, "/icons/arrow.svg"),
			),
			bytes(iconWithIds),
		)
		await report(
			bench("figma export, ids only", { time: 2000 }, () =>
				scopeSvgIds(figmaExport, "/icons/panel.svg"),
			),
			bytes(figmaExport),
		)
		await report(
			bench("illustration, full rename", { time: 2000 }, () =>
				scopeSvgIds(illustration, "/hero/illustration.svg"),
			),
			bytes(illustration),
		)
		await report(
			bench("sprite file, ids only", { time: 2000 }, () =>
				scopeSvgIds(spriteFile, "/icons/sprite.svg"),
			),
			bytes(spriteFile),
		)
	})
})
