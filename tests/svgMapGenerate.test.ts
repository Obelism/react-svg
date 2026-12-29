import { describe, expect, it } from "vitest"

import { generateSvgMap, type SvgFile } from "../src/cli/generate"

const file = (path: string, source: string): SvgFile => ({
	path,
	key: path.slice(0, -".svg".length),
	source,
})

describe("generateSvgMap", () => {
	it("collects every file's dimensions under its key", () => {
		const result = generateSvgMap([
			file("arrow-back.svg", '<svg viewBox="0 0 24 24"/>'),
			file("social/x.svg", '<svg width="48" height="32"/>'),
		])

		expect(result).toMatchObject({
			ok: true,
			svgMap: {
				"arrow-back": { width: 24, height: 24 },
				"social/x": { width: 48, height: 32 },
			},
		})
	})

	it("reports every bad file at once, named relative to the folder", () => {
		const result = generateSvgMap([
			file("good.svg", '<svg viewBox="0 0 24 24"/>'),
			file("bad-em.svg", '<svg width="2em" height="2em"/>'),
			file("social/worse.svg", '<svg viewBox="0 0 0 0"/>'),
		])

		expect(result.ok).toBe(false)
		if (result.ok) return
		expect(result.errors).toHaveLength(2)
		expect(result.errors[0]).toMatch(/^bad-em\.svg: /)
		expect(result.errors[1]).toMatch(/^social\/worse\.svg: /)
	})
})
