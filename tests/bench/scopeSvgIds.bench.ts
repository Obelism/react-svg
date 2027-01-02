// @vitest-environment node
import { describe, test } from "vitest"

import { scopeSvgIds } from "../../src/_shared/scopeSvgIds"
import { report } from "./report"

/**
 * Throughput of the id scoper over realistic file shapes. It runs once per
 * fetched svg on the main thread, so its cost is page-load jank.
 */

const D =
	"M12 2c5.5 0 10 4.5 10 10s-4.5 10-10 10S2 17.5 2 12 6.5 2 12 2zm0 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"

const paths = (count: number, prefix = ""): string =>
	Array.from(
		{ length: count },
		(_, i) =>
			`${prefix}<path d="${D}" fill="#${((i * 17) % 256).toString(16).padStart(2, "0")}3a${i % 10}f" transform="translate(${i * 2} ${i})"/>`,
	).join("")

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
const sprite = `<svg xmlns="http://www.w3.org/2000/svg">${Array.from(
	{ length: 350 },
	(_, i) => `<g id="i${i}">${paths(2)}</g>`,
).join("")}</svg>`

const bytes = (text: string): number => Buffer.byteLength(text)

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
			bench("sprite, ids only", { time: 2000 }, () =>
				scopeSvgIds(sprite, "/icons/sprite.svg"),
			),
			bytes(sprite),
		)
	})
})
