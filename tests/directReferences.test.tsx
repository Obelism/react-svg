import { cleanup, render, waitFor } from "@testing-library/react"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import setupReactSvg, {
	createSvgConfig,
	Svg,
	SvgProvider,
} from "../dist/index.mjs"

let run = 0

const makeConfig = (
	svgMap: Record<
		string,
		{ width: number; height: number; id?: string; path?: string; alt?: string }
	>,
	namespace?: string,
) =>
	setupReactSvg({
		namespace: namespace ?? `direct-${++run}`,
		rootFolder: `/direct/${run}`,
		svgMap,
	})

const DIRECT = { icon: { width: 24, height: 24, id: "icon", alt: "Icon" } }

describe("direct references", () => {
	let fetcher: ReturnType<typeof vi.fn>

	beforeEach(() => {
		fetcher = vi.fn(async () => new Response("<path/>"))
		vi.stubGlobal("fetch", fetcher)
	})

	afterEach(() => {
		vi.unstubAllGlobals()
		cleanup()
	})

	it("puts the file url and fragment in the server html", () => {
		const { Svg, SvgProvider, config } = makeConfig(DIRECT)

		const html = renderToStaticMarkup(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)

		expect(html).toMatch(
			/<use x="0" y="0" href="\/direct\/\d+\/icon\.svg#icon"/,
		)
		expect(html).not.toContain("<defs")
		expect(fetcher).not.toHaveBeenCalled()
	})

	it("renders without a provider and still puts the href in the server html", () => {
		const config = createSvgConfig({
			svgMap: DIRECT,
			rootFolder: "/icons",
			namespace: "noprovider",
		})

		const html = renderToStaticMarkup(<Svg svg="icon" config={config} />)

		expect(html).toContain('href="/icons/icon.svg#icon"')
		expect(fetcher).not.toHaveBeenCalled()
	})

	it("wins over the no-provider inline fallback: no definitions block without a provider", () => {
		const inner = setupReactSvg({
			svgMap: DIRECT,
			rootFolder: "/inner",
			namespace: "inner",
		})

		const html = renderToStaticMarkup(
			<inner.Svg type="link" svg="icon" config={inner.config} />,
		)

		expect(html).toContain('href="/inner/icon.svg#icon"')
		expect(html).not.toContain("<defs")
		expect(fetcher).not.toHaveBeenCalled()
	})

	it("renders with a provider and fetches nothing, no definitions block entry", async () => {
		const { Svg, SvgProvider, config } = makeConfig(DIRECT)

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)

		const use = container.querySelector("use")
		expect(use?.getAttribute("href")).toMatch(/^\/direct\/\d+\/icon\.svg#icon$/)
		expect(container.querySelector("defs")).toBeNull()
		// Let any scheduled load run before asserting it never happened.
		await new Promise((resolve) => setTimeout(resolve, 20))
		expect(fetcher).not.toHaveBeenCalled()
	})

	it("uses the entry's path override as the file url", () => {
		const { Svg, SvgProvider, config } = makeConfig({
			other: { width: 24, height: 24, id: "other", path: "/brand/other.svg" },
		})

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="other" />
			</SvgProvider>,
		)

		expect(container.querySelector("use")?.getAttribute("href")).toBe(
			"/brand/other.svg#other",
		)
	})

	it("points every use at the same file (no namespace in the href)", () => {
		const { Svg, SvgProvider, config } = makeConfig(DIRECT, "named")

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)

		const hrefs = [...container.querySelectorAll("use")].map((use) =>
			use.getAttribute("href"),
		)
		expect(hrefs).toHaveLength(2)
		expect(hrefs[0]).toBe(hrefs[1])
		expect(hrefs[0]).toMatch(/\/icon\.svg#icon$/)
	})

	it("falls back to the definitions block when onLoad is passed, and fires it", async () => {
		const { Svg, SvgProvider, config } = makeConfig({
			icon: { width: 24, height: 24, id: "icon" },
		})
		const onLoad = vi.fn()

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" onLoad={onLoad} />
			</SvgProvider>,
		)

		expect(container.querySelector("use")?.getAttribute("href")).toMatch(
			/^#direct-/,
		)
		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})
		expect(fetcher).toHaveBeenCalledTimes(1)
	})

	it.each([
		["an absolute url", { path: "https://cdn.test/icon.svg" }],
		["a data url", { path: "data:image/svg+xml,<svg/>" }],
		["a protocol-relative url", { path: "//cdn.test/icon.svg" }],
		["a backslash protocol-relative url", { path: "\\\\cdn.test\\icon.svg" }],
		["a mixed-slash protocol-relative url", { path: "/\\cdn.test/icon.svg" }],
		["a padded protocol-relative url", { path: " \t//cdn.test/icon.svg" }],
		["a padded absolute url", { path: " https://cdn.test/icon.svg " }],
		["a padded scheme url", { path: "\nmailto:x" }],
	])("falls back for %s", async (_label, { path }) => {
		const { Svg, SvgProvider, config } = makeConfig({
			icon: { width: 24, height: 24, id: "icon", path },
		})

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)

		expect(container.querySelector("use")?.getAttribute("href")).toMatch(
			/^#direct-/,
		)
		await waitFor(() => {
			expect(fetcher).toHaveBeenCalledTimes(1)
		})
	})

	it.each([
		["a url that already has a fragment", "/icons/arrow.svg#icon"],
		["a padded url that has a fragment", " /a.svg#x "],
	])("falls back for %s", async (_label, path) => {
		const { Svg, SvgProvider, config } = makeConfig({
			icon: { width: 24, height: 24, id: "icon", path },
		})

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)

		expect(container.querySelector("use")?.getAttribute("href")).toMatch(
			/^#direct-/,
		)
		cleanup()
	})

	it("leaves entries without an id on the definitions block", async () => {
		const { Svg, SvgProvider, config } = makeConfig({
			icon: { width: 24, height: 24 },
		})

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)

		expect(container.querySelector("use")?.getAttribute("href")).toMatch(
			/^#direct-/,
		)
		await waitFor(() => {
			expect(fetcher).toHaveBeenCalledTimes(1)
		})
	})

	it("keeps the no-provider inline fallback for an entry without an id", async () => {
		const config = createSvgConfig({
			svgMap: { icon: { width: 24, height: 24 } },
			rootFolder: "/icons",
			namespace: "inline-fallback",
		})

		const { container } = render(<Svg svg="icon" config={config} />)

		await waitFor(() => {
			expect(container.querySelector("svg > g")).not.toBeNull()
		})
		expect(fetcher).toHaveBeenCalledTimes(1)
	})

	it("ignores the id for inline and external renders", async () => {
		const { Svg, SvgProvider, config } = makeConfig({
			icon: { width: 24, height: 24, id: "icon", alt: "Icon" },
		})

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
				<Svg type="external" svg="icon" />
			</SvgProvider>,
		)

		await waitFor(() => {
			expect(container.querySelector("svg > g")).not.toBeNull()
		})
		expect(container.querySelector("use")).toBeNull()
		expect(container.querySelector("img")?.getAttribute("src")).toMatch(
			/\/icon\.svg$/,
		)
		expect(fetcher).toHaveBeenCalledTimes(1)
	})

	it("keeps the id off the outer svg, and lets an id prop land on it", () => {
		const { Svg, SvgProvider, config } = makeConfig(DIRECT)

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" id="outer" />
			</SvgProvider>,
		)

		const svg = container.querySelector("svg")
		expect(svg?.getAttribute("id")).toBe("outer")
		expect(container.querySelector("use")?.getAttribute("href")).toMatch(
			/\/icon\.svg#icon$/,
		)
	})

	it("does not leak the entry id onto the outer svg when no id prop is given", () => {
		const { Svg, SvgProvider, config } = makeConfig(DIRECT)

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)

		expect(container.querySelector("svg")?.hasAttribute("id")).toBe(false)
	})

	it("passes the entry to a consumer renderer, id included", () => {
		const seen: unknown[] = []
		const config = createSvgConfig({
			svgMap: DIRECT,
			rootFolder: "/icons",
			namespace: "custom",
			svgRenderers: {
				custom: ({ entry, url }) => {
					seen.push(entry)
					return createElement("div", { "data-url": url })
				},
			},
		})

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="custom" svg="icon" />
			</SvgProvider>,
		)

		expect(
			container.querySelector("[data-url]")?.getAttribute("data-url"),
		).toBe("/icons/icon.svg")
		expect(seen).toEqual([DIRECT.icon])
		expect(fetcher).not.toHaveBeenCalled()
	})

	it("renders a direct svg inside the server html of a provider", () => {
		const { Svg, SvgProvider, config } = makeConfig({
			...DIRECT,
			plain: { width: 24, height: 24 },
		})

		const html = renderToStaticMarkup(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
				<Svg type="link" svg="plain" />
			</SvgProvider>,
		)

		expect(html).toMatch(
			/<use x="0" y="0" href="\/direct\/\d+\/icon\.svg#icon"/,
		)
		expect(html).toMatch(/<use x="0" y="0" href="#direct-\d+-plain"/)
	})
})
