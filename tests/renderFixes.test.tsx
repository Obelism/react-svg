import { cleanup, render, waitFor } from "@testing-library/react"
import { createRef } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import setupReactSvg from "../dist/index.mjs"

let run = 0

const makeConfig = (
	entry: { x?: number; y?: number; alt?: string; id?: string } = {},
) =>
	setupReactSvg({
		namespace: `fixes-${++run}`,
		rootFolder: `/fixes/${run}`,
		svgMap: { icon: { width: 20, height: 20, ...entry } },
	})

beforeEach(() => {
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => new Response('<svg viewBox="-10 -10 20 20"></svg>')),
	)
})

afterEach(() => {
	cleanup()
	vi.unstubAllGlobals()
	vi.restoreAllMocks()
})

describe("viewBox origin", () => {
	it.each([
		["inline", "inline", {}],
		["link", "link", {}],
		["direct", "link", { id: "icon" }],
	] as const)("ignores the entry x/y for %s", (_, type, extra) => {
		const { Svg, SvgProvider, config } = makeConfig({
			x: -10,
			y: -10,
			...extra,
		})

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type={type} svg="icon" data-testid="outer" />
			</SvgProvider>,
		)

		expect(
			container.querySelector("[data-testid=outer]")?.getAttribute("viewBox"),
		).toBe("0 0 20 20")
	})
})

describe('alt="" override', () => {
	it.each(["inline", "link"] as const)("renders no title for %s", (type) => {
		const { Svg, SvgProvider, config } = makeConfig({ alt: "Icon" })

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type={type} svg="icon" alt="" />
			</SvgProvider>,
		)

		expect(container.querySelector("title")).toBeNull()
	})

	it("empties the img alt for external", () => {
		const { Svg, config } = makeConfig({ alt: "Icon" })

		const { container } = render(
			<Svg type="external" svg="icon" alt="" config={config} />,
		)

		expect(container.querySelector("img")?.getAttribute("alt")).toBe("")
	})
})

describe("external ref", () => {
	const { Svg, config } = makeConfig()

	it("fills an object ref", () => {
		const ref = createRef<HTMLImageElement>()

		const { container, unmount } = render(
			<Svg type="external" svg="icon" ref={ref} config={config} />,
		)

		expect(ref.current).toBe(container.querySelector("img"))
		unmount()
		expect(ref.current).toBeNull()
	})

	it("calls a callback ref with the img, then null", () => {
		const ref = vi.fn()

		const { container, unmount } = render(
			<Svg type="external" svg="icon" ref={ref} config={config} />,
		)

		const img = container.querySelector("img")
		expect(ref.mock.calls).toEqual([[img]])
		unmount()
		expect(ref.mock.calls).toEqual([[img], [null]])
	})

	it("runs the cleanup a callback ref returns", () => {
		const release = vi.fn()
		const ref = vi.fn(() => release)

		const { unmount } = render(
			<Svg type="external" svg="icon" ref={ref} config={config} />,
		)

		expect(release).not.toHaveBeenCalled()
		unmount()
		expect(release).toHaveBeenCalledTimes(1)
		expect(ref).toHaveBeenCalledTimes(1)
	})
})

describe("external onLoad for an image complete on mount", () => {
	const mountComplete = (naturalWidth: number, decode: () => Promise<void>) => {
		const proto = HTMLImageElement.prototype
		vi.spyOn(proto, "complete", "get").mockReturnValue(true)
		vi.spyOn(proto, "naturalWidth", "get").mockReturnValue(naturalWidth)
		// jsdom has no decode to spy on.
		const decodeSpy = vi.fn(decode)
		Object.defineProperty(proto, "decode", {
			configurable: true,
			value: decodeSpy,
		})

		const { Svg, config } = makeConfig()
		const onLoad = vi.fn()
		const { unmount } = render(
			<Svg type="external" svg="icon" onLoad={onLoad} config={config} />,
		)

		return { onLoad, decode: decodeSpy, unmount }
	}

	afterEach(() => {
		Reflect.deleteProperty(HTMLImageElement.prototype, "decode")
	})

	const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

	it("notifies once when it has a natural width", async () => {
		const { onLoad } = mountComplete(20, async () => {})

		await settle()

		expect(onLoad).toHaveBeenCalledTimes(1)
	})

	it("never notifies for a broken image", async () => {
		const { onLoad, decode } = mountComplete(0, async () => {
			throw new Error("broken")
		})

		await settle()

		expect(decode).toHaveBeenCalled()
		expect(onLoad).not.toHaveBeenCalled()
	})

	it("does not notify when it unmounts before decoding", async () => {
		const { onLoad, unmount } = mountComplete(0, async () => {})

		unmount()
		await settle()

		expect(onLoad).not.toHaveBeenCalled()
	})

	it("notifies once a svg without natural width decodes", async () => {
		const { onLoad } = mountComplete(0, async () => {})

		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})
	})
})
