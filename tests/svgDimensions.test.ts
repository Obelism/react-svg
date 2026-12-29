import { describe, expect, it } from "vitest"

import { parseDimensions } from "../src/cli/parseDimensions"

const dims = (source: string) => {
	const result = parseDimensions(source)
	if ("error" in result) throw new Error(result.error)
	return result.dimensions
}

const errorOf = (source: string) => {
	const result = parseDimensions(source)
	if ("dimensions" in result) throw new Error("expected an error")
	return result.error
}

describe("parseDimensions", () => {
	describe("absolute width and height win", () => {
		it("reads unitless and px values", () => {
			expect(dims('<svg width="24" height="16"></svg>')).toEqual({
				width: 24,
				height: 16,
			})
			expect(dims('<svg width="24px" height="16PX"/>')).toEqual({
				width: 24,
				height: 16,
			})
			expect(dims('<svg width="1.5" height=".5"></svg>')).toEqual({
				width: 1.5,
				height: 0.5,
			})
		})

		it("prefers width/height over the viewBox", () => {
			expect(
				dims('<svg width="48" height="32" viewBox="0 0 24 24"></svg>'),
			).toEqual({ width: 48, height: 32 })
		})

		it("takes the viewBox as a fallback when both are 100%", () => {
			expect(
				dims('<svg width="100%" height="100%" viewBox="0 0 10 20"/>'),
			).toEqual({ width: 10, height: 20 })
		})

		it("takes the viewBox when neither is present", () => {
			expect(dims('<svg viewBox="0 0 16 16"></svg>')).toEqual({
				width: 16,
				height: 16,
			})
		})
	})

	describe("viewBox", () => {
		it("keeps only width and height, ignoring the origin", () => {
			expect(dims('<svg viewBox="-10 -10 20 20"></svg>')).toEqual({
				width: 20,
				height: 20,
			})
		})

		it("accepts commas and runs of whitespace", () => {
			expect(dims('<svg viewBox="0,0, 12\n  8"></svg>')).toEqual({
				width: 12,
				height: 8,
			})
		})

		it("uses the same strict decimal grammar as width/height, without px", () => {
			expect(dims('<svg viewBox="0 0 1.5 .5"></svg>')).toEqual({
				width: 1.5,
				height: 0.5,
			})
			expect(dims('<svg viewBox="0 0 1e2 2"></svg>')).toEqual({
				width: 100,
				height: 2,
			})
			expect(errorOf('<svg viewBox="0 0 0x10 24"></svg>')).toMatch(/viewBox/)
			expect(errorOf('<svg viewBox="0 0 24px 24"></svg>')).toMatch(/viewBox/)
			expect(errorOf('<svg viewBox="0 0 Infinity 24"></svg>')).toMatch(
				/viewBox/,
			)
		})

		it("rejects an invalid or non-positive viewBox", () => {
			expect(errorOf('<svg viewBox="0 0 0 24"></svg>')).toMatch(/viewBox/)
			expect(errorOf('<svg viewBox="0 0 -1 24"></svg>')).toMatch(/viewBox/)
			expect(errorOf('<svg viewBox="0 0 24"></svg>')).toMatch(/viewBox/)
			expect(errorOf('<svg viewBox="0 0 a 24"></svg>')).toMatch(/viewBox/)
		})

		it("errors when there is no size at all", () => {
			expect(errorOf("<svg><path /></svg>")).toMatch(/viewBox/)
		})
	})

	describe("root tag parsing", () => {
		it("skips a BOM, comments, the XML declaration and a doctype", () => {
			const source = `\uFEFF<?xml version="1.0" encoding="UTF-8"?>
<!-- an svg -->
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<!DOCTYPE svg [ <!ENTITY x ">"> ]>
<!-- another -->
<svg width="10" height="12"><path /></svg>`

			expect(dims(source)).toEqual({ width: 10, height: 12 })
		})

		it("skips comments and processing instructions inside a doctype subset", () => {
			const source = `<!DOCTYPE svg [
	<!-- it's a > comment -->
	<?pi a > b?>
	<!ENTITY x ">">
]>
<svg width="10" height="12"/>`
			expect(dims(source)).toEqual({ width: 10, height: 12 })
		})

		it("handles both quote styles, multi-line tags and > inside values", () => {
			expect(
				dims(`<svg
	xmlns='http://www.w3.org/2000/svg'
	aria-label="a > b"
	data-note='x > y'
	width = '30'
	height = "40"
><path /></svg>`),
			).toEqual({ width: 30, height: 40 })
		})

		it("does not confuse prefixed attributes with width/height", () => {
			expect(
				errorOf('<svg data-width="10" stroke-width="10"><path /></svg>'),
			).toBeTruthy()
			expect(
				dims('<svg data-width="10" data-height="10" viewBox="0 0 7 9"></svg>'),
			).toEqual({ width: 7, height: 9 })
		})

		it("rejects an unsupported root", () => {
			expect(errorOf("<html></html>")).toMatch(/root element/)
			expect(errorOf("not markup at all")).toMatch(/no <svg>/)
			expect(errorOf("")).toMatch(/no <svg>/)
		})
	})

	describe("unsupported sizes", () => {
		const cases: Array<[string, string]> = [
			["only width", '<svg width="24" viewBox="0 0 24 24"></svg>'],
			["only height", '<svg height="24" viewBox="0 0 24 24"></svg>'],
			["em units", '<svg width="2em" height="2em"></svg>'],
			["percent on one side", '<svg width="100%" height="24"></svg>'],
			["a non-100% percent on both", '<svg width="50%" height="50%"/>'],
			["a viewBox sized in percent", '<svg width="50%" viewBox="0 0 24 24"/>'],
			["both 100% with no viewBox", '<svg width="100%" height="100%"/>'],
			["a zero size", '<svg width="0" height="24"></svg>'],
			["a malformed size", '<svg width="24x" height="24x"></svg>'],
		]

		it.each(cases)("errors on %s", (_label, source) => {
			expect(errorOf(source)).toBeTruthy()
		})
	})
})
