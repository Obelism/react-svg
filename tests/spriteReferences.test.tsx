import { cleanup, render, waitFor } from "@testing-library/react"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import setupReactSvg, {
	createSvgConfig,
	Svg,
	type SvgMap,
} from "../dist/index.mjs"

let run = 0

const SPRITE = "nav.sprite.svg?v=1a2b3c"

const ENTRY = { width: 24, height: 24, sprite: SPRITE }

const makeConfig = (svgMap: SvgMap, rootFolder = `/sprites/${run}`) =>
	setupReactSvg({ namespace: `sprite-${++run}`, rootFolder, svgMap })

const hrefOf = (svgMap: SvgMap, key: string, rootFolder?: string): string => {
	const config = createSvgConfig({
		svgMap,
		rootFolder,
		namespace: `sprite-${++run}`,
	})
	const html = renderToStaticMarkup(<Svg svg={key} config={config} />)
	return /<use [^>]*href="([^"]*)"/.exec(html)?.[1] ?? ""
}

describe("sprite references", () => {
	let fetcher: ReturnType<typeof vi.fn>

	beforeEach(() => {
		fetcher = vi.fn(async () => new Response("<path/>"))
		vi.stubGlobal("fetch", fetcher)
	})

	afterEach(() => {
		vi.unstubAllGlobals()
		cleanup()
	})

	it("puts the sprite url and the key in the server html", () => {
		const { Svg, SvgProvider, config } = makeConfig({ "social/x": ENTRY }, "/i")

		const html = renderToStaticMarkup(
			<SvgProvider config={config}>
				<Svg type="link" svg="social/x" />
			</SvgProvider>,
		)

		expect(html).toContain(`href="/i/${SPRITE}#social/x"`)
		expect(html).not.toContain("<defs")
		expect(fetcher).not.toHaveBeenCalled()
	})

	it("fetches nothing and adds no definitions, with a provider", async () => {
		const { Svg, SvgProvider, config } = makeConfig({ arrow: ENTRY }, "/i/")

		const { container } = render(
			<SvgProvider config={config}>
				<Svg svg="arrow" />
			</SvgProvider>,
		)

		expect(container.querySelector("use")?.getAttribute("href")).toBe(
			`/i/${SPRITE}#arrow`,
		)
		expect(container.querySelector("defs")).toBeNull()
		await new Promise((resolve) => setTimeout(resolve, 20))
		expect(fetcher).not.toHaveBeenCalled()
	})

	it("renders without a provider", () => {
		expect(hrefOf({ arrow: ENTRY }, "arrow", "/i")).toBe(`/i/${SPRITE}#arrow`)
		expect(fetcher).not.toHaveBeenCalled()
	})

	it("wins over the entry's id and path", () => {
		const svgMap = {
			arrow: { ...ENTRY, id: "icon", path: "/brand/arrow.svg" },
		}

		expect(hrefOf(svgMap, "arrow", "/i")).toBe(`/i/${SPRITE}#arrow`)
	})

	it.each([
		["an absolute rootFolder", "https://cdn.test/i"],
		["a protocol-relative rootFolder", "//cdn.test/i"],
	])("falls back to the definitions block for %s", (_label, rootFolder) => {
		expect(hrefOf({ arrow: ENTRY }, "arrow", rootFolder)).not.toContain(
			"sprite.svg",
		)
	})

	it.each([
		["a sprite with a fragment", "arrow", "nav.sprite.svg#x"],
		["a key with a #", "arrow#2", SPRITE],
	])("ignores %s", (_label, key, sprite) => {
		const svgMap = {
			[key]: { ...ENTRY, sprite, id: "icon", path: "/own.svg" },
		}

		expect(hrefOf(svgMap, key, "/i")).toBe("/own.svg#icon")
	})

	it("falls back to the own file's direct reference for an absolute rootFolder", () => {
		const svgMap = { arrow: { ...ENTRY, id: "icon", path: "/own.svg" } }

		expect(hrefOf(svgMap, "arrow", "https://cdn.test/i")).toBe("/own.svg#icon")
	})

	it("ignores the sprite when the rootFolder has a #", () => {
		const svgMap = { arrow: { ...ENTRY, id: "icon", path: "/own.svg" } }

		expect(hrefOf(svgMap, "arrow", "/i#x")).toBe("/own.svg#icon")
	})

	it("ignores the sprite without a rootFolder", () => {
		const own = { ...ENTRY, path: "/own.svg" }

		expect(hrefOf({ arrow: { ...own, id: "icon" } }, "arrow")).toBe(
			"/own.svg#icon",
		)
		expect(() => hrefOf({ arrow: own }, "arrow")).not.toThrow()
		expect(hrefOf({ arrow: own }, "arrow")).not.toContain("sprite.svg")
	})

	it("fetches the own file when onLoad is passed, and fires it", async () => {
		const { Svg, SvgProvider, config } = makeConfig({ arrow: ENTRY }, "/onload")
		const onLoad = vi.fn()

		const { container } = render(
			<SvgProvider config={config}>
				<Svg svg="arrow" onLoad={onLoad} />
			</SvgProvider>,
		)

		expect(container.querySelector("use")?.getAttribute("href")).toMatch(
			/^#sprite-/,
		)
		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})
		expect(fetcher).toHaveBeenCalledTimes(1)
		expect(fetcher.mock.calls[0]?.[0]).toBe("/onload/arrow.svg")
	})

	it("leaves inline, external, custom renderers and getSvgUrl on the own file", async () => {
		const seen: unknown[] = []
		const { Svg, SvgProvider, config, getSvgUrl } = setupReactSvg({
			svgMap: { arrow: ENTRY },
			rootFolder: "/own",
			namespace: "sprite-others",
			svgRenderers: {
				custom: ({ entry, url }) => {
					seen.push(entry, url)
					return createElement("div")
				},
			},
		})

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="arrow" />
				<Svg type="external" svg="arrow" />
				<Svg type="custom" svg="arrow" />
			</SvgProvider>,
		)

		await waitFor(() => {
			expect(container.querySelector("svg > g")).not.toBeNull()
		})
		expect(container.querySelector("use")).toBeNull()
		expect(container.querySelector("img")?.getAttribute("src")).toBe(
			"/own/arrow.svg",
		)
		expect(fetcher.mock.calls[0]?.[0]).toBe("/own/arrow.svg")
		expect(seen).toEqual([ENTRY, "/own/arrow.svg"])
		expect(getSvgUrl("arrow")).toBe("/own/arrow.svg")
	})
})
