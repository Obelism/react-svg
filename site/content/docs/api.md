---
title: API
seoTitle: React SVG API reference
description: Every export of the package, its options and its types.
order: 10
---

```ts
import setupReactSvg, {
	createSvgConfig,
	formatSvgPath,
	resolveSvgUrl,
	Svg,
	SvgProvider,
} from "@obelism/react-svg"
```

`setupReactSvg` is also a named export.

## setupReactSvg

```ts
export const { Svg, SvgProvider, getSvgUrl, config } = setupReactSvg({
	svgMap: {
		bag: { width: 24, height: 24, alt: "Bag" },
	},
	rootFolder: "/svgs",
	namespace: "shop",
})
```

It returns:

- `Svg` and `SvgProvider`: the package's own components, typed to your map.
- `config`: your options with the defaults filled in. Pass it to the provider.
- `getSvgUrl`: the URL of an SVG by name.

It creates no components, so the module can be used by server components.

### Options

| Option | Type | What it does |
| --- | --- | --- |
| `svgMap` | `SvgMap` | The SVGs you can render, by name. Required. |
| `rootFolder` | `string` | The URL folder of the files. Needed for entries without a `path`. |
| `namespace` | `string` | Prefix for DOM ids. Default `_RI`. |
| `svgRenderers` | `SvgRenderMap` | Your own render types. |

### Svg entry

| Field | Type | What it does |
| --- | --- | --- |
| `width`, `height` | `number` | Size of the `viewBox`. Required. |
| `x`, `y` | `number` | Start of the `viewBox`. Only passed on to custom renderers: the browser applies the one in the file. |
| `path` | `string` | URL of the file, instead of `rootFolder` plus name. |
| `alt` | `string` | Text for the SVG. See [accessibility](/docs/styling#accessibility). |
| `id` | `string` | The id on the file's `<svg>`, for a [direct reference](/docs/direct-references). |
| `sprite` | `string` | A file in `rootFolder` that holds this SVG, for a [sprite set](/docs/sprites). |

### Namespace

Two configs that have an SVG with the same name need their own namespace. Without one they share `_RI`, and whichever renders first wins.

```ts
const brand = createSvgConfig({
	svgMap: { logo: { width: 100, height: 40 } },
	rootFolder: "/brand",
	namespace: "brand",
})
```

## SvgProvider

```tsx
<SvgProvider config={config}>{children}</SvgProvider>
```

| Prop | What it is |
| --- | --- |
| `config` | From `setupReactSvg` or `createSvgConfig`. Required. |
| `children` | Your app. |

It gives the config to every `Svg` below it and holds the definitions block for `link`. Make the config once, outside your components: a new object on each render makes every `Svg` below render again.

## Svg

```tsx
<Svg svg="bag" type="link" alt="Bag" className="icon" />
```

| Prop | Type | What it does |
| --- | --- | --- |
| `svg` | name from your map | Which SVG. Required. |
| `type` | `"link"`, `"inline"`, `"external"` or your own | [Render type](/docs/render-types). Default `"link"`. |
| `alt` | `string` | Text for the SVG. Wins over the entry's `alt`. |
| `loading` | `"lazy"` or `"eager"` | For `external`. Default `"lazy"`. |
| `onLoad` | `() => void` | Called once the file has loaded, and again when its URL changes. |
| `config` | `SvgConfig` | Use without a provider. |

Every other prop, such as `className`, `style` or `aria-hidden`, goes to the rendered element.

An unknown name or type renders nothing and logs an error in development.

### Without a provider

```tsx
<Svg svg="bag" type="inline" config={config} />
```

A `link` SVG without a provider for it renders inline. This is meant for tests and single uses: with server components the config is sent once for every element that has it.

## getSvgUrl

```ts
getSvgUrl("bag") // "/svgs/bag.svg"
```

Returns the URL the library loads. It throws for a name that is not in the map.

## createSvgConfig

```ts
const config = createSvgConfig({
	svgMap: { bag: { width: 24, height: 24 } },
	rootFolder: "/svgs",
})
```

Takes the same options as `setupReactSvg` and returns an `SvgConfig`. Use it when you do not need the typed components.

## resolveSvgUrl

```ts
resolveSvgUrl(config, "bag") // "/svgs/bag.svg"
```

The entry's `path`, or else `rootFolder` plus the name and `.svg`. It throws for an unknown name, and when it needs a `rootFolder` and there is none.

## formatSvgPath

```ts
formatSvgPath("bag", "/svgs") // "/svgs/bag.svg"
```

Joins a folder and a name. It throws without a folder.

## Custom renderers

A renderer is a component that adds a render type.

```tsx title="framed-svg.tsx"
"use client"

import type { SvgEntry, SvgRendererProps } from "@obelism/react-svg"

import type { svgMap } from "./svg-map"

type Props = SvgRendererProps<Record<keyof typeof svgMap, SvgEntry>>

export function FramedSvg({ url, alt, entry }: Props) {
	return (
		<span className="frame">
			<img src={url} alt={alt ?? entry.alt ?? ""} />
		</span>
	)
}
```

```ts title="svg-config.ts"
import setupReactSvg from "@obelism/react-svg"

import { FramedSvg } from "./framed-svg"
import { svgMap } from "./svg-map"

export const { Svg, SvgProvider, config } = setupReactSvg({
	svgMap,
	rootFolder: "/svgs",
	svgRenderers: { framed: FramedSvg },
})
```

It receives `url`, `svg`, `entry`, `alt`, `loading`, `onLoad` and every other prop you passed. The names `link`, `inline` and `external` are taken.

## Loading

`link` and `inline` fetch each file once and keep it in memory. A failed request is tried three more times after a network error or a status of 500 and up, 408 or 429. A response that is an HTML page is not used.

## Types

| Type | What it is |
| --- | --- |
| `SvgEntry` | One entry of the map. |
| `SvgMap` | The map: entries by name. |
| `SvgOptions` | What you pass to `setupReactSvg` and `createSvgConfig`. |
| `SvgConfig` | The options with defaults filled in. |
| `SvgProps` | The props of `Svg`. |
| `SvgComponentProps` | `SvgProps` plus `config`. |
| `SvgProviderProps` | The props of `SvgProvider`. |
| `SvgRenderer` | A renderer component. |
| `SvgRendererProps` | What a renderer receives. |
| `SvgRenderMap` | Renderers by render type. |
| `SvgElement`, `SvgProviderElement` | `Svg` and `SvgProvider` typed to one map. |
| `GetSvgUrl` | `getSvgUrl` typed to one map. |

To get the props of your own `Svg`:

```ts
import type { ComponentProps } from "react"

import { Svg } from "./svg-config"

export type IconProps = ComponentProps<typeof Svg>
```
