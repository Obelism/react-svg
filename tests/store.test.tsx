import { act, cleanup, render, waitFor } from "@testing-library/react"
import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import setupReactSvg from "../dist/index.mjs"

let run = 0

const makeConfig = () =>
	setupReactSvg({
		namespace: `store-${++run}`,
		rootFolder: `/store/${run}`,
		svgMap: {
			icon: { width: 1, height: 1, alt: "Icon" },
			other: { width: 1, height: 1, alt: "Other" },
		},
	})

const ok = (markup: string) => async () => new Response(markup)

const deferred = () => {
	let resolve: (markup: string) => void = () => {}
	const promise = new Promise<Response>((res) => {
		resolve = (markup) => res(new Response(markup))
	})
	return { fetch: vi.fn(() => promise), respond: resolve }
}

describe("markup store", () => {
	beforeEach(() => {
		vi.useFakeTimers({ shouldAdvanceTime: true })
	})

	afterEach(() => {
		vi.useRealTimers()
		vi.unstubAllGlobals()
		cleanup()
		document.body.innerHTML = ""
	})

	it("serves a remount from cache without a second fetch", async () => {
		const { Svg, SvgProvider, config } = makeConfig()
		const fetcher = vi.fn(ok("<path/>"))
		vi.stubGlobal("fetch", fetcher)

		const first = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
			</SvgProvider>,
		)
		await waitFor(() => {
			expect(first.container.querySelector("svg > g path")).not.toBeNull()
		})
		first.unmount()

		const second = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
			</SvgProvider>,
		)
		expect(second.container.querySelector("svg > g path")).not.toBeNull()
		expect(fetcher).toHaveBeenCalledTimes(1)
	})

	it("shares one request between concurrent uses", async () => {
		const { Svg, SvgProvider, config } = makeConfig()
		const d = deferred()
		vi.stubGlobal("fetch", d.fetch)

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
				<Svg type="inline" svg="icon" />
			</SvgProvider>,
		)

		await act(async () => {
			d.respond("<path/>")
		})

		await waitFor(() => {
			expect(container.querySelectorAll("svg > g path").length).toBe(2)
		})
		expect(d.fetch).toHaveBeenCalledTimes(1)
	})

	it("retries a transient failure", async () => {
		const { Svg, SvgProvider, config } = makeConfig()
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(new Response("oops", { status: 503 }))
			.mockResolvedValueOnce(new Response("<path/>"))
		vi.stubGlobal("fetch", fetcher)

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
			</SvgProvider>,
		)

		await waitFor(() => {
			expect(fetcher).toHaveBeenCalledTimes(1)
		})
		await act(async () => {
			await vi.advanceTimersByTimeAsync(1_500)
		})

		await waitFor(() => {
			expect(container.querySelector("svg > g path")).not.toBeNull()
		})
		expect(fetcher).toHaveBeenCalledTimes(2)
	})

	it("stops retrying after three attempts", async () => {
		const { Svg, SvgProvider, config } = makeConfig()
		const fetcher = vi.fn(async () => new Response("oops", { status: 503 }))
		vi.stubGlobal("fetch", fetcher)
		const error = vi.spyOn(console, "error").mockImplementation(() => {})

		const { container } = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
			</SvgProvider>,
		)

		for (let i = 0; i < 8; i++) {
			await act(async () => {
				await vi.advanceTimersByTimeAsync(10_000)
			})
		}

		expect(fetcher).toHaveBeenCalledTimes(4)
		expect(container.querySelector("svg > g")).toBeNull()
		error.mockRestore()
	})

	it("tries a failed 404 again on a later mount", async () => {
		const { Svg, SvgProvider, config } = makeConfig()
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(
				new Response("missing", { status: 404, statusText: "Not Found" }),
			)
			.mockResolvedValueOnce(new Response("<path/>"))
		vi.stubGlobal("fetch", fetcher)

		const first = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
			</SvgProvider>,
		)
		await waitFor(() => {
			expect(fetcher).toHaveBeenCalledTimes(1)
		})
		first.unmount()

		const second = render(
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
			</SvgProvider>,
		)
		await waitFor(() => {
			expect(second.container.querySelector("svg > g path")).not.toBeNull()
		})
		expect(fetcher).toHaveBeenCalledTimes(2)
	})

	it("keeps the same DOM nodes inside the group across parent re-renders", async () => {
		const { Svg, SvgProvider, config } = makeConfig()
		vi.stubGlobal("fetch", ok("<path/>"))

		const tree = (label: string) => (
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" data-label={label} />
			</SvgProvider>
		)

		const { container, rerender } = render(tree("one"))
		await waitFor(() => {
			expect(container.querySelector("svg > g path")).not.toBeNull()
		})

		const path = container.querySelector("svg > g path")
		const group = container.querySelector("svg > g")

		rerender(tree("two"))
		rerender(tree("three"))

		expect(container.querySelector("svg > g path")).toBe(path)
		expect(container.querySelector("svg > g")).toBe(group)
	})

	it("hydrates server HTML without a mismatch even when the store is warm", async () => {
		const { Svg, SvgProvider, config } = makeConfig()
		vi.stubGlobal("fetch", ok("<path/>"))

		const tree = (
			<SvgProvider config={config}>
				<Svg type="inline" svg="icon" />
			</SvgProvider>
		)

		const warm = render(tree)
		await waitFor(() => {
			expect(warm.container.querySelector("svg > g path")).not.toBeNull()
		})
		warm.unmount()

		const errors = vi.spyOn(console, "error").mockImplementation(() => {})
		const html = renderToString(tree)
		expect(html).not.toContain("<path")

		const host = document.createElement("div")
		host.innerHTML = html
		document.body.appendChild(host)

		await act(async () => {
			hydrateRoot(host, tree)
		})

		expect(errors).not.toHaveBeenCalled()
		await waitFor(() => {
			expect(host.querySelector("svg > g path")).not.toBeNull()
		})
		errors.mockRestore()
	})

	it("hydrates a warm linked svg without a mismatch and then defines it", async () => {
		const { Svg, SvgProvider, config } = makeConfig()
		vi.stubGlobal("fetch", ok("<path/>"))

		const tree = (
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>
		)

		const warm = render(tree)
		await waitFor(() => {
			expect(warm.container.querySelector("defs > g path")).not.toBeNull()
		})
		warm.unmount()

		const errors = vi.spyOn(console, "error").mockImplementation(() => {})
		const html = renderToString(tree)
		expect(html).not.toContain("<defs")

		const host = document.createElement("div")
		host.innerHTML = html
		document.body.appendChild(host)

		await act(async () => {
			hydrateRoot(host, tree)
		})

		expect(errors).not.toHaveBeenCalled()
		await waitFor(() => {
			expect(host.querySelector("defs > g path")).not.toBeNull()
		})
		errors.mockRestore()
	})

	it("refetches on a link remount after a final failure", async () => {
		const { Svg, SvgProvider, config } = makeConfig()
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(
				new Response("missing", { status: 404, statusText: "Not Found" }),
			)
			.mockResolvedValueOnce(new Response("<path/>"))
		vi.stubGlobal("fetch", fetcher)
		const error = vi.spyOn(console, "error").mockImplementation(() => {})

		const first = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)
		await waitFor(() => {
			expect(fetcher).toHaveBeenCalledTimes(1)
		})
		first.unmount()

		const second = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)
		await waitFor(() => {
			expect(second.container.querySelector("defs > g path")).not.toBeNull()
		})
		expect(fetcher).toHaveBeenCalledTimes(2)
		error.mockRestore()
	})

	it("loads a link svg that the provider's linked set already remembers", async () => {
		const { Svg, SvgProvider, config } = makeConfig()
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(
				new Response("missing", { status: 404, statusText: "Not Found" }),
			)
			.mockResolvedValueOnce(new Response("<path/>"))
		vi.stubGlobal("fetch", fetcher)
		const error = vi.spyOn(console, "error").mockImplementation(() => {})

		const first = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)
		await waitFor(() => {
			expect(fetcher).toHaveBeenCalledTimes(1)
		})
		// A remount inside the same provider reuses the set entry.
		first.rerender(
			<SvgProvider config={config}>
				<Svg type="link" svg="other" />
			</SvgProvider>,
		)
		first.rerender(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)

		await waitFor(() => {
			expect(first.container.querySelector("defs > g path")).not.toBeNull()
		})
		error.mockRestore()
	})

	it("renders inline and fires onLoad when the provider and the config prop resolve different urls", async () => {
		const first = setupReactSvg({
			namespace: "same-ns",
			rootFolder: "/same-ns-a",
			svgMap: { icon: { width: 1, height: 1 } },
		})
		const second = setupReactSvg({
			namespace: "same-ns",
			rootFolder: "/same-ns-b",
			svgMap: { icon: { width: 1, height: 1 } },
		})
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) => new Response(`<path data-url="${url}"/>`)),
		)
		const onLoad = vi.fn()

		const { container } = render(
			<first.SvgProvider config={first.config}>
				<second.Svg svg="icon" config={second.config} onLoad={onLoad} />
			</first.SvgProvider>,
		)

		await waitFor(() => {
			expect(onLoad).toHaveBeenCalledTimes(1)
		})
		expect(
			container
				.querySelector("svg[viewBox] > g path")
				?.getAttribute("data-url"),
		).toBe("/same-ns-b/icon.svg")
		expect(container.querySelector("defs > g")).toBeNull()
	})

	it("retries a link svg when a remount happens during the backoff", async () => {
		const { Svg, SvgProvider, config } = makeConfig()
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(new Response("oops", { status: 503 }))
			.mockResolvedValueOnce(new Response("<path/>"))
		vi.stubGlobal("fetch", fetcher)
		const error = vi.spyOn(console, "error").mockImplementation(() => {})

		const first = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)
		await waitFor(() => {
			expect(fetcher).toHaveBeenCalledTimes(1)
		})
		first.unmount()

		const second = render(
			<SvgProvider config={config}>
				<Svg type="link" svg="icon" />
			</SvgProvider>,
		)
		await act(async () => {
			await vi.advanceTimersByTimeAsync(2_000)
		})

		await waitFor(() => {
			expect(second.container.querySelector("defs > g path")).not.toBeNull()
		})
		expect(fetcher).toHaveBeenCalledTimes(2)
		error.mockRestore()
	})
})
