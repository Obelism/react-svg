---
title: SVG icons in Waku
seoTitle: SVG icons in Waku with server components
description: Set up React SVG in a Waku app and use your SVG files by name.
order: 4
---

The setup is the same as in [Next.js](/docs/nextjs): a config module without `"use client"` and one provider.

## Generate the svg map

```sh
npm install @obelism/react-svg
npx @obelism/react-svg generate public/svgs --out src/svg-map.ts
```

## Create the config

```ts title="src/svg-config.ts"
import setupReactSvg from "@obelism/react-svg"

import { svgMap } from "./svg-map"

export const { Svg, SvgProvider, config, getSvgUrl } = setupReactSvg({
	svgMap,
	rootFolder: "/svgs",
})
```

## Add the provider

```tsx title="src/pages/_layout.tsx"
import type { ReactNode } from "react"

import { config, SvgProvider } from "../svg-config"

export default async function RootLayout({
	children,
}: {
	children: ReactNode
}) {
	return <SvgProvider config={config}>{children}</SvgProvider>
}

export const getConfig = async () => ({ render: "static" }) as const
```

## Use an SVG

```tsx title="src/pages/index.tsx"
import { Svg } from "../svg-config"

export default async function HomePage() {
	return <Svg svg="bag" className="icon" aria-hidden="true" />
}
```

## Preload and custom renderers

Both work as in Next.js. See [preload an icon](/docs/nextjs#preload-an-icon-above-the-fold). A renderer goes in its own `"use client"` module, which the config imports.
