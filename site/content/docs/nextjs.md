---
title: SVG icons in Next.js
seoTitle: SVG icons in Next.js with the App Router
description: Set up React SVG once and use your SVG files by name in server and client components.
order: 3
---

You need no loader and no change to `next.config`. Your SVGs stay files in `public`.

## Generate the svg map

```sh
npm install @obelism/react-svg
npx @obelism/react-svg generate public/svgs --out app/svg-map.ts
```

## Create the config

Leave `"use client"` out of this module. It holds plain data, so server components can import from it. The library marks its own components as client code.

```ts title="app/svg-config.ts"
import setupReactSvg from "@obelism/react-svg"

import { svgMap } from "./svg-map"

export const { Svg, SvgProvider, config, getSvgUrl } = setupReactSvg({
	svgMap,
	rootFolder: "/svgs",
})
```

## Add the provider

Put it in the root layout.

```tsx title="app/layout.tsx"
import { config, SvgProvider } from "./svg-config"

export default function RootLayout({
	children,
}: {
	children: React.ReactNode
}) {
	return (
		<html lang="en">
			<body>
				<SvgProvider config={config}>{children}</SvgProvider>
			</body>
		</html>
	)
}
```

## Use it in a server or client component

```tsx title="app/page.tsx"
import { Svg } from "./svg-config"

export default function Page() {
	return <Svg svg="bag" className="icon" aria-hidden="true" />
}
```

In a client component the import is the same. Do not pass `onLoad` from a server component: functions cannot cross to the client.

## Preload an icon above the fold

A `link` or `inline` SVG is empty until the browser has fetched its file. For a logo or another icon that is seen first, start that fetch early with `preload` from `react-dom`.

```tsx title="app/layout.tsx"
import { preload } from "react-dom"

import { config, getSvgUrl, SvgProvider } from "./svg-config"

export default function RootLayout({
	children,
}: {
	children: React.ReactNode
}) {
	preload(getSvgUrl("bag"), { as: "fetch", crossOrigin: "anonymous" })

	return (
		<html lang="en">
			<body>
				<SvgProvider config={config}>{children}</SvgProvider>
			</body>
		</html>
	)
}
```

`crossOrigin` is needed, also for your own domain. Without it the browser fetches the file twice.

With React 17 or 18, render the tag yourself: `<link rel="preload" as="fetch" crossOrigin="anonymous" href={getSvgUrl("bag")} />`.

Preload only a few icons. Skip the ones that are [direct references](/docs/direct-references): they are in the server's HTML and the browser loads them itself.

> [!WARNING]
> Call `getSvgUrl` from a module without `"use client"`. If a client module re-exports it, calling it during a server render throws.

## Render with next/image

A renderer adds a render type of your own. It is a component, so give it its own `"use client"` module.

```tsx title="app/image-svg.tsx"
"use client"

import type { SvgEntry, SvgRendererProps } from "@obelism/react-svg"
import Image from "next/image"

import type { svgMap } from "./svg-map"

type Props = SvgRendererProps<Record<keyof typeof svgMap, SvgEntry>>

export function ImageSvg({
	url,
	alt,
	entry,
	svg: _svg,
	...rest
}: Props) {
	return (
		<Image
			{...rest}
			src={url}
			alt={alt || entry.alt || ""}
			width={entry.width}
			height={entry.height}
			unoptimized
		/>
	)
}
```

```ts title="app/svg-config.ts"
import setupReactSvg from "@obelism/react-svg"

import { ImageSvg } from "./image-svg"
import { svgMap } from "./svg-map"

export const { Svg, SvgProvider, config, getSvgUrl } = setupReactSvg({
	svgMap,
	rootFolder: "/svgs",
	svgRenderers: { image: ImageSvg },
})
```

```tsx
<Svg svg="bag" type="image" />
```

`next/image` does not resize or compress SVGs, so `unoptimized` serves the file as it is. If you do not need what `next/image` adds, `type="external"` does the job.

## One provider, more sets

If you make a second config, give it its own `namespace`, so that two SVGs with the same name do not collide. See the [API](/docs/api#namespace).
