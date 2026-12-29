import { describe, expect, it } from "vitest"

import { generateSvgMap } from "../src/cli/generateSvgMap"

const icon = (key: string, source = '<svg viewBox="0 0 24 24"/>') => ({
	key,
	path: `${key}.svg`,
	source,
})

describe("generateSvgMap", () => {
	it("collects every file's dimensions as sorted [key, dimensions] entries", () => {
		const result = generateSvgMap([
			icon("social/x", '<svg width="48" height="32"/>'),
			icon("arrow-back"),
		])

		expect(result).toEqual({
			ok: true,
			entries: [
				["arrow-back", { width: 24, height: 24 }],
				["social/x", { width: 48, height: 32 }],
			],
			source: expect.stringContaining('"arrow-back"'),
		})
	})

	it("keeps __proto__ as a real entry", () => {
		const result = generateSvgMap([icon("__proto__")])

		expect(result.ok).toBe(true)
		if (!result.ok) return
		expect(result.entries).toEqual([["__proto__", { width: 24, height: 24 }]])
		expect(result.source).toContain(
			'["__proto__"]: { "width": 24, "height": 24 }',
		)
	})

	it("refuses names that cannot be resolved as a url", () => {
		const result = generateSvgMap([
			icon("hash#"),
			icon("query?"),
			icon("percent%20"),
			icon("back\\slash"),
			icon("a/b%c/d"),
			icon("fine"),
		])

		expect(result.ok).toBe(false)
		if (result.ok) return
		expect(result.errors).toHaveLength(5)
		for (const error of result.errors) {
			expect(error).toMatch(/rename/)
		}
		expect(result.errors[0]).toMatch(/^hash#\.svg: /)
		expect(result.errors[4]).toMatch(/^a\/b%c\/d\.svg: /)
	})

	it("reports every bad file at once, named relative to the folder", () => {
		const result = generateSvgMap([
			icon("good"),
			icon("bad-em", '<svg width="2em" height="2em"/>'),
			icon("social/worse", '<svg viewBox="0 0 0 0"/>'),
			{ ...icon("unreadable"), error: "cannot read file: EACCES" },
		])

		expect(result.ok).toBe(false)
		if (result.ok) return
		expect(result.errors).toHaveLength(3)
		expect(result.errors[0]).toMatch(/^bad-em\.svg: /)
		expect(result.errors[1]).toMatch(/^social\/worse\.svg: /)
		expect(result.errors[2]).toBe("unreadable.svg: cannot read file: EACCES")
	})
})
