import type React from "react"
import { describe, expectTypeOf, it } from "vitest"

import setupReactSvg, { createSvgConfig, Svg, SvgProvider } from "../dist/index"

const SVG_MAP = {
	arrowBack: { width: 800, height: 800, alt: "Back arrow" },
	logo: { path: "/logo.svg", width: 100, height: 20 },
}

const {
	Svg: BoundSvg,
	SvgProvider: BoundProvider,
	getSvgUrl,
	config: boundConfig,
} = setupReactSvg({
	svgMap: SVG_MAP,
	rootFolder: "/icons",
	svgRenderers: {
		nextImage: ({ svg, url, entry }) => (
			<img src={url} width={entry.width} alt={String(svg)} />
		),
	},
})

describe("setupReactSvg", () => {
	it("types the svg keys and the render types", () => {
		const _valid = (
			<BoundProvider config={boundConfig}>
				<BoundSvg svg="arrowBack" />
				<BoundSvg svg="logo" type="inline" />
				<BoundSvg svg="logo" type="nextImage" className="x" data-foo="bar" />
				{/* @ts-expect-error unknown svg key */}
				<BoundSvg svg="nope" />
				{/* @ts-expect-error unknown render type */}
				<BoundSvg svg="logo" type="nope" />
			</BoundProvider>
		)
	})

	it("requires the provider to be given a config", () => {
		// @ts-expect-error the provider no longer carries a pre-filled config
		const _missing = <BoundProvider>{null}</BoundProvider>
	})

	it("hands back a config shaped for the provider", () => {
		expectTypeOf(boundConfig.namespace).toEqualTypeOf<string>()
		expectTypeOf(boundConfig.svgMap).toEqualTypeOf<typeof SVG_MAP>()
	})

	it("keeps the documented React.ComponentProps escape hatch working", () => {
		type BoundSvgProps = React.ComponentProps<typeof BoundSvg>

		expectTypeOf<BoundSvgProps["svg"]>().toEqualTypeOf<"arrowBack" | "logo">()
	})

	it("types getSvgUrl against the svg map", () => {
		expectTypeOf(getSvgUrl("arrowBack")).toEqualTypeOf<string>()
		// @ts-expect-error unknown svg key
		getSvgUrl("nope")
	})
})

describe("plain components", () => {
	it("infers the svg map from the provider's config", () => {
		const config = createSvgConfig({
			svgMap: SVG_MAP,
			rootFolder: "/icons",
			namespace: "🦦",
		})

		const _valid = (
			<SvgProvider config={config}>
				<Svg svg="arrowBack" type="link" />
			</SvgProvider>
		)
	})

	it("does not accept options in place of a config", () => {
		const _invalid = (
			// @ts-expect-error the provider takes a resolved config, not raw options
			<SvgProvider svgMap={SVG_MAP} rootFolder="/icons">
				{null}
			</SvgProvider>
		)
	})

	it("infers the svg map from a config prop", () => {
		const config = createSvgConfig({ svgMap: SVG_MAP, rootFolder: "/icons" })

		const _valid = <Svg svg="logo" type="inline" config={config} />
		// @ts-expect-error unknown svg key
		const _invalid = <Svg svg="nope" config={config} />
	})
})

const DIRECT_SVG_MAP = {
	arrowBack: { width: 800, height: 800, id: "icon" },
}

describe("a direct reference entry", () => {
	it("accepts an id on an svg entry", () => {
		const {
			Svg: DirectSvg,
			SvgProvider,
			config,
		} = setupReactSvg({
			svgMap: DIRECT_SVG_MAP,
			rootFolder: "/icons",
		})

		const _valid = (
			<SvgProvider config={config}>
				<DirectSvg svg="arrowBack" type="link" />
			</SvgProvider>
		)
	})

	it("keeps id optional", () => {
		const {
			Svg: PlainSvg,
			SvgProvider,
			config,
		} = setupReactSvg({
			svgMap: { arrowBack: { width: 800, height: 800 } },
			rootFolder: "/icons",
		})

		const _valid = (
			<SvgProvider config={config}>
				<PlainSvg svg="arrowBack" type="link" />
			</SvgProvider>
		)
	})

	it("types id on SvgEntry as an optional string", () => {
		expectTypeOf<{ width: number; height: number; id: string }>().toExtend<
			import("../dist/index").SvgEntry
		>()
		expectTypeOf<{ width: number; height: number }>().toExtend<
			import("../dist/index").SvgEntry
		>()
		expectTypeOf<import("../dist/index").SvgEntry["id"]>().toEqualTypeOf<
			string | undefined
		>()
	})
})

// The shape a generated svg map has: compact plain data, every entry with the
// same literal dimensions and no `alt`.
const GENERATED_SVG_MAP = {
	"arrow-back": { width: 24, height: 24 },
	"social/x": { width: 48, height: 32 },
}

const generated = setupReactSvg({
	svgMap: GENERATED_SVG_MAP,
	rootFolder: "/icons",
})

describe("generated svg map", () => {
	it("types the svg keys from the generated shape", () => {
		const _valid = (
			<generated.SvgProvider config={generated.config}>
				<generated.Svg svg="arrow-back" />
				<generated.Svg svg="social/x" type="inline" />
				{/* @ts-expect-error unknown svg key */}
				<generated.Svg svg="social" />
			</generated.SvgProvider>
		)

		type GeneratedSvgProps = React.ComponentProps<typeof generated.Svg>
		expectTypeOf<GeneratedSvgProps["svg"]>().toEqualTypeOf<
			"arrow-back" | "social/x"
		>()
	})

	it("resolves keys under the root folder without a path", () => {
		expectTypeOf(generated.getSvgUrl("social/x")).toEqualTypeOf<string>()
	})

	it("accepts an alt override spread over a generated entry", () => {
		const logo = setupReactSvg({
			svgMap: {
				...GENERATED_SVG_MAP,
				"arrow-back": { ...GENERATED_SVG_MAP["arrow-back"], alt: "Back" },
			},
			rootFolder: "/icons",
		})

		const _valid = <logo.Svg svg="arrow-back" type="link" />
	})

	it("accepts a sprite on an svg entry", () => {
		const sprite = createSvgConfig({
			svgMap: {
				arrow: { width: 24, height: 24, sprite: "nav.sprite.svg?v=1a2b3c" },
			},
			rootFolder: "/icons",
		})

		expectTypeOf(sprite.svgMap.arrow.sprite).toEqualTypeOf<string>()
	})
})
