import { cleanup, render, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import setupReactSvg from "../dist/index.mjs"

describe("markup safety", () => {
	let run = 0
	const makeConfig = (
		svgMap: Record<string, { width: number; height: number }>,
	) =>
		setupReactSvg({
			namespace: `safety-${++run}`,
			rootFolder: `/safety/${run}`,
			svgMap,
		})

	afterEach(() => {
		vi.unstubAllGlobals()
		cleanup()
	})

	it("scopes colliding ids of two svg files apart", async () => {
		const { Svg, SvgProvider, config } = makeConfig({
			first: { width: 1, height: 1 },
			second: { width: 1, height: 1 },
		})
		const markup = (stop: string) =>
			`<linearGradient id="a"><stop stop-color="${stop}"/></linearGradient><rect fill="url(#a)"/>`
		vi.stubGlobal(
			"fetch",
			vi.fn(
				async (url: string) =>
					new Response(url.includes("first") ? markup("red") : markup("blue")),
			),
		)

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="first" />
				<Svg type="inline" svg="second" />
			</SvgProvider>,
		)

		await waitFor(() => {
			expect(container.querySelectorAll("svg > g [id]").length).toBe(2)
		})

		const gradients = [...container.querySelectorAll("svg > g [id]")]
		const ids = gradients.map((gradient) => gradient.getAttribute("id"))
		expect(new Set(ids).size).toBe(2)

		// Each fill references its own file's gradient.
		const rects = [...container.querySelectorAll("svg > g rect")]
		expect(rects.map((rect) => rect.getAttribute("fill"))).toEqual(
			ids.map((id) => `url(#${id})`),
		)
		expect(
			gradients[0]?.querySelector("stop")?.getAttribute("stop-color"),
		).toBe("red")
		expect(
			gradients[1]?.querySelector("stop")?.getAttribute("stop-color"),
		).toBe("blue")
	})

	it("does not inject an HTML document served with 200", async () => {
		const { Svg, SvgProvider, config } = makeConfig({
			icon: { width: 1, height: 1 },
		})
		vi.stubGlobal(
			"fetch",
			vi.fn(
				async () =>
					new Response("<!doctype html><html><body>app shell</body></html>"),
			),
		)
		const error = vi.spyOn(console, "error").mockImplementation(() => {})

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
			</SvgProvider>,
		)

		await new Promise((resolve) => setTimeout(resolve, 30))
		expect(container.innerHTML).not.toContain("app shell")
		expect(container.querySelector("g")).toBeNull()
		error.mockRestore()
	})
})
