import { cleanup, fireEvent, render, waitFor } from "@testing-library/react"
import { StrictMode, useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import setupReactSvg, {
	createSvgConfig,
	resolveSvgUrl,
	Svg,
	SvgProvider,
} from "../dist/index.mjs"

describe("setupReactSvg", () => {
	const { Svg, SvgProvider, getSvgUrl, config } = setupReactSvg({
		namespace: "🧪",
		rootFolder: "/path/to",
		svgMap: {
			icon: {
				height: 16,
				width: 9,
				alt: "Icon",
			},
			iconWithPath: {
				path: "/custom/place/icon.svg",
				height: 16,
				width: 9,
				alt: "Icon with path",
			},
		},
		svgRenderers: {
			customElement: ({ url }) => (
				<div id="customElement">
					<img src={url} alt="Custom alt tag" />
				</div>
			),
		},
	})

	it("Image with default alt", () => {
		const { getByAltText } = render(
			<SvgProvider config={config}>
				<Svg type="external" svg="icon" />
			</SvgProvider>,
		)
		getByAltText("Icon")
		cleanup()
	})

	it("Image with alt overwrite", () => {
		const { getByAltText } = render(
			<SvgProvider config={config}>
				<Svg type="external" svg="icon" alt="Something different" />
			</SvgProvider>,
		)
		getByAltText("Something different")
		cleanup()
	})

	it("SVG inline default alt", () => {
		const { getByTitle, container } = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
			</SvgProvider>,
		)
		getByTitle("Icon")
		const svgs = container.querySelectorAll("svg")
		expect(svgs.length).toBe(1)
		cleanup()
	})

	it("SVG inline alt overwrite", () => {
		const { getByTitle, container } = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" alt="Something different" />
			</SvgProvider>,
		)
		getByTitle("Something different")
		const svgs = container.querySelectorAll("svg")
		expect(svgs.length).toBe(1)
		cleanup()
	})

	it("SVG link default alt", () => {
		const { getByTitle, container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)

		getByTitle("Icon")
		const use = container.querySelector("use")
		expect(!!use).toBe(true)
		cleanup()
	})

	it("SVG link alt overwrite", () => {
		const { getByTitle, container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" alt="🪩" />
			</SvgProvider>,
		)

		getByTitle("🪩")
		const use = container.querySelector("use")
		expect(!!use).toBe(true)
		cleanup()
	})

	it("Custom element", () => {
		const { getByAltText, container } = render(
			<SvgProvider config={config}>
				<Svg type="customElement" svg="icon" />
			</SvgProvider>,
		)

		getByAltText("Custom alt tag")
		const use = container.querySelector("#customElement")
		expect(!!use).toBe(true)
		cleanup()
	})

	it("hands renderers the resolved url", () => {
		const { getByAltText } = render(
			<SvgProvider config={config}>
				<Svg type="customElement" svg="icon" />
			</SvgProvider>,
		)

		expect(getByAltText("Custom alt tag").getAttribute("src")).toBe(
			"/path/to/icon.svg",
		)
		cleanup()
	})

	// Under the v2 protocol a renderer was handed `folder` and joined the
	// filename itself, so an entry's `path` override was silently ignored by
	// every custom render type. Resolving the url before it crosses the seam is
	// what fixes that.
	it("hands renderers the per-entry path override", () => {
		const { getByAltText } = render(
			<SvgProvider config={config}>
				<Svg type="customElement" svg="iconWithPath" />
			</SvgProvider>,
		)

		expect(getByAltText("Custom alt tag").getAttribute("src")).toBe(
			"/custom/place/icon.svg",
		)
		cleanup()
	})

	it("external respects the per-entry path override", () => {
		const { getByAltText } = render(
			<SvgProvider config={config}>
				<Svg type="external" svg="iconWithPath" />
			</SvgProvider>,
		)

		expect(getByAltText("Icon with path").getAttribute("src")).toBe(
			"/custom/place/icon.svg",
		)
		cleanup()
	})

	// Every render type is handed the same props now, including `loading`.
	// `<svg>` has no such attribute, so the adapters that ignore it must drop
	// it rather than let it through with the pass-through bag.
	it.each(["inline", "link"])(
		"does not leak loading onto the %s svg element",
		(type) => {
			const { container } = render(
				<SvgProvider config={config}>
					<Svg type={type} svg="icon" loading="lazy" data-target="" />
				</SvgProvider>,
			)

			// Not `querySelector("svg")`: the provider's <defs> block is an <svg>
			// too, and it comes first in the DOM.
			const target = container.querySelector("svg[data-target]")

			expect(target).not.toBeNull()
			expect(target?.hasAttribute("loading")).toBe(false)
			cleanup()
		},
	)

	it("getSvgUrl falls back to rootFolder", () => {
		expect(getSvgUrl("icon")).toBe("/path/to/icon.svg")
	})

	it("getSvgUrl uses the per-entry path override", () => {
		expect(getSvgUrl("iconWithPath")).toBe("/custom/place/icon.svg")
	})

	it("getSvgUrl throws for an unknown svg key", () => {
		// @ts-expect-error - intentionally an invalid key to test the runtime guard
		expect(() => getSvgUrl("doesNotExist")).toThrow(/Unknown svg provided/)
	})
})

describe("Svg / SvgProvider as plain components", () => {
	const SVG_MAP = {
		icon: { height: 16, width: 9, alt: "Icon" },
	}

	it("takes its config from the provider", () => {
		const config = createSvgConfig({ svgMap: SVG_MAP, rootFolder: "/path/to" })

		const { getByAltText } = render(
			<SvgProvider config={config}>
				<Svg type="external" svg="icon" />
			</SvgProvider>,
		)

		expect(getByAltText("Icon").getAttribute("src")).toBe("/path/to/icon.svg")
		cleanup()
	})

	it("defaults to the link type and uses the configured namespace", () => {
		const config = createSvgConfig({
			svgMap: SVG_MAP,
			rootFolder: "/path/to",
			namespace: "🧪",
		})

		const { getByTitle, container } = render(
			<SvgProvider config={config}>
				<Svg svg="icon" />
			</SvgProvider>,
		)

		getByTitle("Icon")
		expect(container.querySelector("use")?.getAttribute("href")).toBe(
			"#🧪-icon",
		)
		cleanup()
	})

	it("takes a config prop without a provider", () => {
		const config = createSvgConfig({ svgMap: SVG_MAP, rootFolder: "/path/to" })

		const { getByTitle, container } = render(
			<Svg type="inline" svg="icon" config={config} alt="Inline icon" />,
		)

		getByTitle("Inline icon")
		expect(container.querySelectorAll("svg").length).toBe(1)
		cleanup()
	})

	describe("a link svg with the config prop", () => {
		beforeEach(() => {
			vi.stubGlobal(
				"fetch",
				vi.fn(async () => ({ ok: true, text: async () => "<path/>" })),
			)
		})

		afterEach(() => {
			vi.unstubAllGlobals()
			cleanup()
		})

		let run = 0
		const makeConfig = (namespace?: string) =>
			createSvgConfig({
				svgMap: SVG_MAP,
				rootFolder: `/direct/${++run}`,
				namespace,
			})

		it("renders inline, not as an empty link, without a provider", async () => {
			const config = makeConfig()

			const { container } = render(<Svg svg="icon" config={config} />)

			await waitFor(() => {
				expect(container.querySelector("svg > g path")).not.toBeNull()
			})
			expect(container.querySelector("use")).toBeNull()
		})

		it("stays a link when the provider has the same config", async () => {
			const config = makeConfig("same")

			const { container } = render(
				<SvgProvider config={config}>
					<Svg svg="icon" config={config} />
				</SvgProvider>,
			)

			await waitFor(() => {
				expect(container.querySelector("defs > g path")).not.toBeNull()
			})
			expect(container.querySelector("use")?.getAttribute("href")).toBe(
				"#same-icon",
			)
		})

		it("renders inline when the provider has another namespace", async () => {
			const config = makeConfig("mine")
			const other = makeConfig("theirs")

			const { container } = render(
				<SvgProvider config={other}>
					<Svg svg="icon" config={config} />
				</SvgProvider>,
			)

			await waitFor(() => {
				expect(container.querySelector("svg > g path")).not.toBeNull()
			})
			expect(container.querySelector("use")).toBeNull()
		})

		it("renders inline when the provider's svg map lacks the key", async () => {
			const config = createSvgConfig({
				svgMap: { icon: { width: 1, height: 1 } },
				rootFolder: "/direct/mine",
				namespace: "mine",
			})
			const other = createSvgConfig({
				svgMap: { other: { width: 1, height: 1 } },
				rootFolder: "/direct/theirs",
				namespace: "mine",
			})

			const { container } = render(
				<SvgProvider config={other}>
					<Svg svg="icon" config={config} />
				</SvgProvider>,
			)

			await waitFor(() => {
				expect(container.querySelector("svg > g path")).not.toBeNull()
			})
			expect(container.querySelector("use")).toBeNull()
		})

		it("renders inline when the provider resolves the same key to another url", async () => {
			const config = createSvgConfig({
				svgMap: { icon: { width: 1, height: 1 } },
				rootFolder: "/direct/same-mine",
				namespace: "same",
			})
			const other = createSvgConfig({
				svgMap: { icon: { width: 1, height: 1 } },
				rootFolder: "/direct/same-theirs",
				namespace: "same",
			})
			vi.stubGlobal(
				"fetch",
				vi.fn(async (url: string) => new Response(`<path data-url="${url}"/>`)),
			)

			const { container } = render(
				<SvgProvider config={other}>
					<Svg svg="icon" config={config} />
				</SvgProvider>,
			)

			await waitFor(() => {
				expect(
					container
						.querySelector("svg[viewBox] > g path")
						?.getAttribute("data-url"),
				).toBe("/direct/same-mine/icon.svg")
			})
			expect(container.querySelector("use")).toBeNull()
		})
	})

	it("throws a helpful error without a config", () => {
		expect(() => render(<Svg type="inline" svg="icon" />)).toThrow(
			/No svg config found/,
		)
		cleanup()
	})

	it("only defines the svgs from its own map when two configs share a namespace", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) => ({
				ok: true,
				text: async () => `<path data-url="${url}" />`,
			})),
		)

		const first = setupReactSvg({
			rootFolder: "/first",
			svgMap: { alpha: { width: 1, height: 1 } },
		})
		const second = setupReactSvg({
			rootFolder: "/second",
			svgMap: { beta: { width: 1, height: 1 } },
		})

		const { container } = render(
			<>
				<first.SvgProvider config={first.config}>
					<first.Svg svg="alpha" type="link" />
				</first.SvgProvider>
				<second.SvgProvider config={second.config}>
					<second.Svg svg="beta" type="link" />
				</second.SvgProvider>
			</>,
		)

		await waitFor(() => {
			expect(container.querySelectorAll("defs > g").length).toBe(2)
		})

		const ids = [...container.querySelectorAll("defs > g")]
			.map((group) => group.id)
			.sort()

		expect(ids).toEqual(["_RI-alpha", "_RI-beta"])

		vi.unstubAllGlobals()
		cleanup()
	})

	/**
	 * The hazard the README's `namespace` section documents. Two configs that
	 * both omit `namespace` share the `_RI` default, so an svg name they have in
	 * common is defined twice under one id.
	 *
	 * jsdom does not render `<use>`, so this pins the mechanism rather than the
	 * paint: the duplicate id, and the `getElementById` lookup a browser performs
	 * to resolve `href="#id"` — which returns the first match, for both of them.
	 */
	it("resolves both <use>s to one definition when two configs share a namespace and a key", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) => ({
				ok: true,
				text: async () => `<path data-url="${url}" />`,
			})),
		)

		const brand = setupReactSvg({
			rootFolder: "/brand",
			svgMap: { logo: { width: 1, height: 1 } },
		})
		const docs = setupReactSvg({
			rootFolder: "/docs",
			svgMap: { logo: { width: 1, height: 1 } },
		})

		const { container } = render(
			<>
				<brand.SvgProvider config={brand.config}>
					<brand.Svg svg="logo" type="link" />
				</brand.SvgProvider>
				<docs.SvgProvider config={docs.config}>
					<docs.Svg svg="logo" type="link" />
				</docs.SvgProvider>
			</>,
		)

		await waitFor(() => {
			expect(container.querySelectorAll("defs > g").length).toBe(2)
		})

		const definitions = [...container.querySelectorAll("defs > g")]

		// Two definitions under one id, and both <use>s pointing at it.
		expect(definitions.map((group) => group.id)).toEqual([
			"_RI-logo",
			"_RI-logo",
		])
		expect(
			[...container.querySelectorAll("use")].map((use) =>
				use.getAttribute("href"),
			),
		).toEqual(["#_RI-logo", "#_RI-logo"])

		// They hold different markup — each fetched its own config's url.
		expect(
			definitions.map((group) =>
				group.querySelector("path")?.getAttribute("data-url"),
			),
		).toEqual(["/brand/logo.svg", "/docs/logo.svg"])

		// But the lookup resolves to the first, so the second config's svg
		// renders as the first config's file. This is the silent failure.
		expect(
			document
				.getElementById("_RI-logo")
				?.querySelector("path")
				?.getAttribute("data-url"),
		).toBe("/brand/logo.svg")

		vi.unstubAllGlobals()
		cleanup()
	})

	it("keeps two configs apart when each names its own namespace", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) => ({
				ok: true,
				text: async () => `<path data-url="${url}" />`,
			})),
		)

		const brand = setupReactSvg({
			namespace: "_brand",
			rootFolder: "/named-brand",
			svgMap: { logo: { width: 1, height: 1 } },
		})
		const docs = setupReactSvg({
			namespace: "_docs",
			rootFolder: "/named-docs",
			svgMap: { logo: { width: 1, height: 1 } },
		})

		const { container } = render(
			<>
				<brand.SvgProvider config={brand.config}>
					<brand.Svg svg="logo" type="link" />
				</brand.SvgProvider>
				<docs.SvgProvider config={docs.config}>
					<docs.Svg svg="logo" type="link" />
				</docs.SvgProvider>
			</>,
		)

		await waitFor(() => {
			expect(container.querySelectorAll("defs > g").length).toBe(2)
		})

		expect(
			[...container.querySelectorAll("defs > g")].map((group) => group.id),
		).toEqual(["_brand-logo", "_docs-logo"])

		// Each id now resolves to the markup of the config that defined it.
		expect(
			document
				.getElementById("_brand-logo")
				?.querySelector("path")
				?.getAttribute("data-url"),
		).toBe("/named-brand/logo.svg")
		expect(
			document
				.getElementById("_docs-logo")
				?.querySelector("path")
				?.getAttribute("data-url"),
		).toBe("/named-docs/logo.svg")

		vi.unstubAllGlobals()
		cleanup()
	})

	it.each(["inline", "link"] as const)(
		"renders a %s svg without xml:space",
		(type) => {
			const config = createSvgConfig({
				svgMap: SVG_MAP,
				rootFolder: "/path/to",
			})

			const { container } = render(
				<Svg type={type} svg="icon" config={config} />,
			)

			const svg = container.querySelector("svg[viewBox]")
			expect(svg).not.toBeNull()
			expect(svg?.hasAttribute("xml:space")).toBe(false)
			cleanup()
		},
	)

	it.each(["inline", "link"] as const)(
		"renders no empty <title> for a %s svg without alt text",
		(type) => {
			const config = createSvgConfig({
				svgMap: { untitled: { width: 1, height: 1 } },
				rootFolder: "/path/to",
			})

			const { container } = render(
				<Svg type={type} svg="untitled" config={config} />,
			)

			expect(container.querySelector("svg[viewBox]")).not.toBeNull()
			expect(container.querySelector("title")).toBeNull()
			cleanup()
		},
	)

	it("hides the definitions block without display: none", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => ({ text: async () => "<path/>" })),
		)

		const { Svg, SvgProvider, config } = setupReactSvg({
			namespace: "_hidden",
			rootFolder: "/hidden",
			svgMap: { icon: { width: 1, height: 1 } },
		})

		const { container } = render(
			<SvgProvider config={config}>
				<Svg svg="icon" type="link" />
			</SvgProvider>,
		)

		await waitFor(() => {
			expect(container.querySelector("defs")).not.toBeNull()
		})

		const block = container.querySelector("svg:has(> defs)") as SVGSVGElement
		expect(block.style.display).not.toBe("none")
		expect(block.style.position).toBe("absolute")
		expect(block.style.overflow).toBe("hidden")
		expect(block.style.width).toBe("0px")
		expect(block.style.height).toBe("0px")
		expect(block.style.pointerEvents).toBe("none")
		expect(block.getAttribute("width")).toBe("0")
		expect(block.getAttribute("height")).toBe("0")
		expect(block.getAttribute("aria-hidden")).toBe("true")

		vi.unstubAllGlobals()
		cleanup()
	})

	it("exports only the supported runtime surface", async () => {
		const pkg = await import("../dist/index.mjs")

		expect(Object.keys(pkg).sort()).toEqual([
			"Svg",
			"SvgProvider",
			"createSvgConfig",
			"default",
			"formatSvgPath",
			"resolveSvgUrl",
			"setupReactSvg",
		])
	})

	it("resolveSvgUrl works on a standalone config", () => {
		const config = createSvgConfig({ svgMap: SVG_MAP, rootFolder: "/path/to" })

		expect(resolveSvgUrl(config, "icon")).toBe("/path/to/icon.svg")
	})
})

const StateSettingCounter = ({
	type,
	SvgComponent,
	calls,
}: {
	type: "inline" | "link" | "external"
	SvgComponent: typeof Svg
	calls: () => void
}) => {
	const [count, setCount] = useState(0)
	return (
		<>
			<span data-count={count} />
			<SvgComponent
				type={type}
				svg="icon"
				onLoad={() => {
					calls()
					setCount((value) => value + 1)
				}}
			/>
		</>
	)
}

describe("onLoad", () => {
	// Each case gets its own namespace *and* rootFolder. The linked set is shared
	// by namespace and the fetched markup is cached by url, so two cases sharing
	// either one are not independent.
	const makeConfig = (id: string) =>
		setupReactSvg({
			namespace: `ns-${id}`,
			rootFolder: `/${id}`,
			svgMap: { icon: { width: 1, height: 1, alt: "Icon" } },
		})

	beforeEach(() => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => ({ ok: true, text: async () => "<path/>" })),
		)
	})

	afterEach(() => {
		vi.unstubAllGlobals()
		cleanup()
	})

	it("fires for an inline render", async () => {
		const { Svg, SvgProvider, config } = makeConfig("inline")
		const onLoad = vi.fn()

		render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" onLoad={onLoad} />
			</SvgProvider>,
		)

		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})
	})

	it("fires for an inline render only once its markup has arrived", async () => {
		const { Svg, SvgProvider, config } = makeConfig("inline-deferred")
		let respond: (markup: string) => void = () => {}
		vi.stubGlobal(
			"fetch",
			vi.fn(
				() =>
					new Promise((resolve) => {
						respond = (markup) =>
							resolve({ ok: true, text: async () => markup })
					}),
			),
		)
		const onLoad = vi.fn()

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" onLoad={onLoad} />
			</SvgProvider>,
		)

		expect(onLoad).not.toHaveBeenCalled()

		respond("<path/>")

		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})
		expect(container.querySelector("svg > g > path")).not.toBeNull()
	})

	it("fires once for an inline render, not on every render", async () => {
		const { Svg, SvgProvider, config } = makeConfig("inline-once")
		const onLoad = vi.fn()

		const tree = (
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" onLoad={onLoad} />
			</SvgProvider>
		)

		const { rerender } = render(tree)
		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})

		rerender(tree)
		rerender(tree)

		expect(onLoad).toHaveBeenCalledTimes(1)
	})

	it("fires once for an inline render when onLoad changes identity every render", async () => {
		const { Svg, SvgProvider, config } = makeConfig("inline-identity")
		const onLoad = vi.fn()
		const tree = () => (
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" onLoad={() => onLoad()} />
			</SvgProvider>
		)

		const { rerender } = render(tree())
		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})

		rerender(tree())
		rerender(tree())

		expect(onLoad).toHaveBeenCalledTimes(1)
	})

	it("keeps a linked svg's definition when an app-level SWR fetcher answers its cache key", async () => {
		const swr = await import("swr")
		const config = createSvgConfig({
			svgMap: { icon: { width: 1, height: 1 } },
			rootFolder: "/app-swr",
		})
		vi.stubGlobal("fetch", async () => ({
			ok: true,
			text: async () => "<path/>",
		}))
		const realFetch = globalThis.fetch
		const fetcher = vi.fn(async (key: string) => {
			const res = await realFetch(key)
			return res.json()
		})

		const { container } = render(
			<swr.SWRConfig value={{ fetcher }}>
				<SvgProvider config={config}>
					<Svg type="link" svg="icon" />
				</SvgProvider>
			</swr.SWRConfig>,
		)

		await waitFor(() => {
			expect(container.querySelector("defs > g path")).not.toBeNull()
		})
	})

	it("fires again when an inline render switches to another svg", async () => {
		const { Svg, SvgProvider, config } = setupReactSvg({
			namespace: "ns-inline-switch",
			rootFolder: "/inline-switch",
			svgMap: {
				first: { width: 1, height: 1 },
				second: { width: 1, height: 1 },
			},
		})
		const onLoad = vi.fn()

		const { rerender } = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="first" onLoad={onLoad} />
			</SvgProvider>,
		)
		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})

		rerender(
			<SvgProvider config={config}>
				<Svg type="inline" svg="second" onLoad={onLoad} />
			</SvgProvider>,
		)
		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(2)
		})
	})

	it("fires again for an inline render that returns to a loaded svg after a pending one", async () => {
		const { Svg, SvgProvider, config } = setupReactSvg({
			namespace: "ns-inline-return",
			rootFolder: "/inline-return",
			svgMap: {
				first: { width: 1, height: 1 },
				second: { width: 1, height: 1 },
			},
		})
		const fetcher = vi.fn(async (url: string) => {
			if (url.includes("second")) return new Promise<Response>(() => {})
			return new Response("<path/>")
		})
		vi.stubGlobal("fetch", fetcher)
		const onLoad = vi.fn()

		const tree = (svg: "first" | "second") => (
			<SvgProvider config={config}>
				<Svg type="inline" svg={svg} onLoad={onLoad} />
			</SvgProvider>
		)

		const { rerender } = render(tree("first"))
		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})

		rerender(tree("second"))
		rerender(tree("first"))

		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(2)
		})
	})

	it("fires once for an inline render under StrictMode", async () => {
		const { Svg, SvgProvider, config } = setupReactSvg({
			namespace: "ns-inline-strict",
			rootFolder: "/inline-strict",
			svgMap: { icon: { width: 1, height: 1 } },
		})
		vi.stubGlobal("fetch", async () => new Response("<path/>"))
		const onLoad = vi.fn()

		const { container } = render(
			<StrictMode>
				<SvgProvider config={config}>
					<Svg type="inline" svg="icon" onLoad={onLoad} />
				</SvgProvider>
			</StrictMode>,
		)
		await waitFor(() => {
			expect(container.querySelector("svg > g path")).not.toBeNull()
		})
		await new Promise((resolve) => setTimeout(resolve, 20))

		expect(onLoad).toHaveBeenCalledTimes(1)
	})

	it("fires for a link render once the definitions block is populated", async () => {
		const { Svg, SvgProvider, config } = makeConfig("link")
		const onLoad = vi.fn()

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" onLoad={onLoad} />
			</SvgProvider>,
		)

		// The markup has not arrived on the first paint, so neither has onLoad.
		expect(onLoad).not.toHaveBeenCalled()

		await waitFor(() => {
			expect(container.querySelector("defs > g")).not.toBeNull()
		})

		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})
	})

	it("fires for an external render when the image loads", () => {
		const { Svg, SvgProvider, config } = makeConfig("external")
		const onLoad = vi.fn()

		const { getByAltText } = render(
			<SvgProvider config={config}>
				<Svg type="external" svg="icon" onLoad={onLoad} />
			</SvgProvider>,
		)

		// jsdom never loads an <img> on its own, so this has to be driven.
		expect(onLoad).not.toHaveBeenCalled()

		fireEvent.load(getByAltText("Icon"))

		expect(onLoad).toHaveBeenCalledTimes(1)
	})

	it.each(["inline", "link"] as const)(
		"does not inject a failed response for a %s render",
		async (type) => {
			const { Svg, SvgProvider, config } = makeConfig(`not-found-${type}`)
			const notFound = vi.fn(
				async () =>
					new Response("<html><body>Not found</body></html>", {
						status: 404,
						statusText: "Not Found",
					}),
			)
			vi.stubGlobal("fetch", notFound)
			const onLoad = vi.fn()

			const { container } = render(
				<SvgProvider config={config}>
					<Svg type={type} svg="icon" onLoad={onLoad} />
				</SvgProvider>,
			)

			await waitFor(() => {
				expect(notFound).toHaveBeenCalledTimes(1)
			})
			await new Promise((resolve) => setTimeout(resolve, 20))

			expect(container.innerHTML).not.toContain("Not found")
			expect(container.querySelector("g")).toBeNull()
			if (type === "link") expect(onLoad).not.toHaveBeenCalled()
		},
	)

	// Pinning current behaviour, not endorsing it: an inline render both writes
	// the linked set and fills the url-keyed cache, so a later link render of the
	// same key reports loaded without fetching anything itself. The linked set
	// work has to preserve this or change it knowingly.
	it("a prior inline render makes a later link render fire onLoad with no fetch of its own", async () => {
		const { Svg, SvgProvider, config } = makeConfig("cross")

		const first = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
			</SvgProvider>,
		)
		await waitFor(() => {
			expect(first.container.querySelector("svg > g")).not.toBeNull()
		})
		cleanup()

		const deadFetch = vi.fn(() => new Promise(() => {}))
		vi.stubGlobal("fetch", deadFetch)

		const onLoad = vi.fn()
		render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" onLoad={onLoad} />
			</SvgProvider>,
		)

		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})
		expect(deadFetch).not.toHaveBeenCalled()
	})

	it.each(["inline", "link", "external"] as const)(
		"fires a %s onLoad once when it sets state",
		async (type) => {
			const {
				Svg: BoundSvg,
				SvgProvider: Provider,
				config,
			} = makeConfig(`state-${type}`)
			const calls = vi.fn()

			const { container } = render(
				<Provider config={config}>
					<StateSettingCounter
						type={type}
						SvgComponent={BoundSvg}
						calls={calls}
					/>
				</Provider>,
			)
			if (type === "external") {
				fireEvent.load(container.querySelector("img") as HTMLImageElement)
			}

			await waitFor(() => {
				expect(
					container.querySelector("[data-count]")?.getAttribute("data-count"),
				).toBe("1")
			})
			await new Promise((resolve) => setTimeout(resolve, 30))

			expect(calls).toHaveBeenCalledTimes(1)
			if (type === "external") {
				fireEvent.load(container.querySelector("img") as HTMLImageElement)
				expect(calls).toHaveBeenCalledTimes(1)
			}
		},
	)
})
