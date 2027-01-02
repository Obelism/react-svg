# React SVG

**SVG icons in React that stay files. Show them by name, under 5 kB gzipped.**

[Website](https://www.obelism.studio/open-source/react-svg) ·
[Docs](https://www.obelism.studio/docs/react-svg) ·
[npm](https://www.npmjs.com/package/@obelism/react-svg)

<p>
    <a aria-label="NPM version" href="https://www.npmjs.com/package/@obelism/react-svg">
        <img alt="" src="https://badgen.net/npm/v/@obelism/react-svg">
    </a>
    <a aria-label="License" href="https://github.com/Obelism/react-SVG/blob/main/LICENSE">
        <img alt="" src="https://badgen.net/npm/license/@obelism/react-svg">
    </a>
</p>

[![One file, bag.svg, shown in four places of a shop: a bag link, a button, an empty state and an order status.](https://raw.githubusercontent.com/Obelism/react-svg/main/.github/images/hero.webp)](https://www.obelism.studio/open-source/react-svg)

```sh
npm install @obelism/react-svg
```

Render SVGs without turning them into React components. There are three ways to show one, and you pick one per icon:

![Three render types side by side. Link keeps one copy in the page, inline a copy per place, external is an image.](https://raw.githubusercontent.com/Obelism/react-svg/main/.github/images/types.webp)

<table>
<tr>
<td width="50%" valign="top"><img src="https://raw.githubusercontent.com/Obelism/react-svg/main/.github/images/names.webp" alt="An editor completes the name of an icon with bag, boots, cap and tee."><br><b>Typed names.</b> A misspelled name is a type error.</td>
<td width="50%" valign="top"><img src="https://raw.githubusercontent.com/Obelism/react-svg/main/.github/images/files.webp" alt="The generate command turns four SVG files into a map with their names and sizes."><br><b>Generated from a folder.</b> One command reads your SVGs and writes their names and sizes.</td>
</tr>
</table>

- **External** (`external`) is a lazy loaded image with the right aspect ratio. The fastest to load, but the page can't style what is in it.
- **Link** (`link`, the default) puts the SVG in the page once and refers to it wherever you show it. It still follows `fill: currentColor` in each place. A good middle ground between speed and control.
- **Inline** (`inline`) lets you style every part of the SVG. Its full markup is in the page once for every place you show it.

## Quick start

```ts
// app/svg-config.ts — an ordinary module, no "use client" needed
import setupReactSvg from '@obelism/react-svg'

export const { SvgProvider, Svg, config } = setupReactSvg({
	svgMap: {
		arrowBack: {
			path: '/SVGs/arrow-back.svg',
			width: 800,
			height: 800,
			x: 0,
			y: 0,
			alt: 'Back arrow',
		},
	},
})
```

In the initialization there needs to be an object of all SVGs that you support. This is a key/value object with path, viewbox info and alt tag. This gives you back the two components, the resolved `config`, and [`getSvgUrl`](#getsvgurl).

Nothing is created here — `setupReactSvg` hands back the components this package already exports, narrowed to your svg map. That is what lets this file stay server-safe: it holds plain data, so a server component can import from it, and only the components themselves cross into the browser.

Pass the `config` to the provider, and it reaches every `Svg` below it. Then on each SVG you say which one to show and how to load it; `link`, `external` or `inline`.

```tsx
<SvgProvider config={config}>
    <header>
        <a href='/previous'>
            <Svg type="link" svg='arrowBack' />
            Back to overview
        </a>
    </header>

    <main>...</main>

    <footer>
        <a href='/previous'>
            <Svg type="link" svg='arrowBack' />
            Previous article
        </a>

        <a href='/next'>
            <span className="flipped">
                <Svg type="link" svg='arrowBack' alt="Forward arrow" />
            </span>
            Next article
        </a>
    </footer>
</SvgProvider>
```

Upgrading from v2? See [migrating to v3](#migrating-to-v3).

## API

This library consist of three parts; a provider, a consumer and the setup that binds both to your configuration.

### setupReactSvg

```ts
export const { SvgProvider, Svg, getSvgUrl } = setupReactSvg({
    svgMap: {...},
    rootFolder: "/images/icons",
    namespace: "🦦",
    svgRenderers: {...}
})
```

`setupReactSvg` creates nothing. It returns the very same `Svg` and `SvgProvider` this package exports, narrowed to one svg map so your keys and custom render types autocomplete without repeating the configuration at every call site. Next to the two components it returns [`getSvgUrl`](#getsvgurl) and the resolved `config`, which the provider needs and which you can hand to any component yourself (see [using the components directly](#using-the-components-directly)).

Because it only narrows types, the components stay ordinary module exports — which is what keeps them usable across the React server component boundary. See [React server components](#react-server-components--nextjs-app-router--waku).

Accepted arguments;

#### svgMap

```ts
...
svgMap: {
    arrowBack: {
        path: '/SVGs/arrow-back.svg',
        width: 800,
        height: 800,
        x: 0,
        y: 0,
        alt: 'Back arrow',
    },
},
...
```

This is the key/value store for all SVGs you want in your application. The provided key is used to load it using the component. It supports the following options;

- `path` {string} - Path of the SVG, optional when the rootFolder is set
- `width` {number} - Viewbox width of the SVG
- `height` {number} - Viewbox height of the SVG
- `x` {number} - (optional) Horizontal start position of the SVG Viewbox. The browser applies the file's own viewBox origin, so the built-in render types ignore it; it is only passed on to custom renderers
- `y` {number} - (optional) Vertical start position of the SVG Viewbox. Like `x`, only passed on to custom renderers
- `alt` {string} - (optional) SVG alt text, rendered as the `<title>` of `link` and `inline` svgs. Leave it empty for decorative usage: no `<title>` is rendered then, so pass `aria-hidden` to hide the svg from assistive tech. An `alt` prop on `Svg` overrides it per usage; `alt=""` marks that usage as decorative (no `<title>`, or `alt=""` on an `external` image)
- `id` {string} - (optional) The id on the svg file's root element. Set it to let `type="link"` point straight at the file instead of fetching it into the definitions block; see [Direct references](#direct-references). Ignored by `inline`, `external` and custom renderers. A directly referenced file is parsed as strict XML by the browser, where the fetched path is forgiving: a missing `xmlns`, a bare `&` or another XML error makes it render blank, so set this only on files that are well-formed XML
- `sprite` {string} - (optional) A file in `rootFolder` holding this svg among others, extension and optional query included, such as `nav.sprite.svg?v=1a2b3c`. `type="link"` then points at that file; see [Sprite sets](#sprite-sets)

#### rootFolder

```ts
...
rootFolder: "/images/icons",
...
```

When having most SVGs in the same folder this feature can be used skip having to set a path for each SVG. For example when setting this value to; `/images/icons`. It would automatically generate the path for the `arrowBack` like this; `/images/icons/arowBack.svg`.

#### namespace

```ts
...
namespace: "🦦",
...
```

To make references to the loaded SVGs we make use of ids. By default these are prefixed by; `_RI`. So for the the `arrowBack` the id would be; `_RI-arrowBack`. However if this gives problems in your application or you want to add some flair you can modify this to any string; `🦦-arrowBack`.

⚠️ **Give every configuration its own namespace as soon as you have more than one.** The namespace is what keeps two configurations apart — it scopes both the `<defs>` ids and the shared cache the linked SVGs are tracked in. `namespace` is optional and defaults to `_RI`, so two configurations that both leave it unset share that default.

That is fine until they also share an svg *name*. Both then emit a definition under the same `${namespace}-${key}` id, and a duplicate id in one document means every `<use>` pointing at it resolves to whichever definition rendered first. The symptom is an SVG rendering as the wrong file, with nothing logged and nothing failing:

```ts
// Two configs, both on the default namespace, both with a `logo`.
const brand = createSvgConfig({ svgMap: { logo: { width: 100, height: 40 } }, rootFolder: '/brand' })
const docs  = createSvgConfig({ svgMap: { logo: { width: 64,  height: 64 } }, rootFolder: '/docs'  })
// Both define #_RI-logo. Whichever renders first wins, for both of them.

// Fixed by naming them:
const brand = createSvgConfig({ /* … */ namespace: '_brand' })
const docs  = createSvgConfig({ /* … */ namespace: '_docs'  })
```

This is a deliberate trade-off rather than an oversight. Making `namespace` required would cost every single-configuration application a mandatory option to solve a problem only multi-configuration applications have — and it would not help two of them that picked the same string anyway. One configuration is the common case and needs no namespace at all; the [examples](examples) each run on one and set none.

#### svgRenderers

An optional argument for your own custom render functions. This is convenient to be used in meta frameworks like NextJS if you want to utilize their Image components.

```tsx
...
svgRenderers: {
    'custom-image': ({ url, alt }) => (
        <div id="customElement">
            <img src={url} alt={alt} />
        </div>
    )
}
...
```

### SvgProvider

```tsx
<SvgProvider config={config} />
```

This is the provider that keeps track of the context for the Svgs that use the `type="link"`. This contains the context provider and a hidden SVG that has the SVG `<defs>`.

`config` is required and is the only prop besides `children`. Take it from `setupReactSvg`, or build one with [`createSvgConfig`](#using-the-components-directly). Build it once, at module scope — a config created inline is a new object on every render, and every `Svg` below the provider re-renders with it.

If you're only using `inline` and `external` you can skip the provider entirely and pass `config` straight to each `Svg`, though see the cost noted in [using the components directly](#using-the-components-directly).

### Svg

```tsx
<Svg type="link" svg="arrowBack" alt="Forward arrow" />
```

This is the primitive component that can be used to show the SVG. It will either render a; `<img />` for when the type is external or a `<svg>` for when the type is `link` or `inline`. For each type of rendering extra props can be passed to be used as html attributes; `className`, `style`, `data-*`, etc.

Specific arguments;

#### type

Type of rendering the SVG;

- `external` - Renders an image tag and links to the path of the SVG
- `link` (default) - Lazy loads the SVG in the provider and links it up using the id. An entry with an `id` points straight at the file instead; see [Direct references](#direct-references).
- `inline` - Lazy loads the SVG in the component

#### svg

Key of the SVF to be rendered. This value needs to match up with a key you passed as a singular SVG entry in the `setupReactSvg`.

#### loading

Specifically for when using `external`. This library relies on the [loading](https://developer.mozilla.org/en-US/docs/Web/Performance/Lazy_loading#images_and_iframes) attribute for images. The default behavior that we pass is `lazy`. For above the fold SVGs it's recommended to use `eager`.

### getSvgUrl

```ts
getSvgUrl('arrowBack') // => '/SVGs/arrow-back.svg'
```

Resolves the same URL this library itself would fetch for a given `svg` key — the entry's `path` if set, otherwise `rootFolder` plus the generated filename. Useful anywhere you need the raw URL outside of a `Svg` component, e.g. to [preload a critical icon](#preloading-critical-icons). Throws if the key isn't in `svgMap`.

### Using the components directly

`Svg` and `SvgProvider` are plain React components, exported from the package. `setupReactSvg` is a convenience on top of them, not a requirement — build the config yourself with `createSvgConfig` and everything below the provider works the same:

```tsx
import { createSvgConfig, resolveSvgUrl, Svg, SvgProvider } from '@obelism/react-svg'

const SVG_MAP = {
	arrowBack: { path: '/SVGs/arrow-back.svg', width: 800, height: 800, alt: 'Back arrow' },
}

export const svgConfig = createSvgConfig({ svgMap: SVG_MAP, rootFolder: '/images/icons' })

const App = () => (
	<SvgProvider config={svgConfig}>
		<Svg svg="arrowBack" type="link" />
	</SvgProvider>
)

resolveSvgUrl(svgConfig, 'arrowBack') // => '/SVGs/arrow-back.svg'
```

Build the config at module scope, the same way you would with any other context value — the components use its identity to skip re-renders.

A single `Svg` can also render with no provider at all, by taking the `config` directly:

```tsx
<Svg svg="arrowBack" type="inline" config={svgConfig} />
```

A `type="link"` (the default) needs a definitions block, which only a provider renders. With no provider — or one whose namespace differs or whose svg map lacks the key — `<Svg svg="arrowBack" config={svgConfig} />` renders itself inline instead of leaving an empty `<svg>`.

**This is an escape hatch, not the normal path.** It exists for isolated usage, tests and stories. Under React server components the config is serialized into the payload *once per element that carries it*, so a whole page of them ships your entire svg map that many times over. The provider serializes it once. Reach for the prop when there is no provider to reach for, not to avoid adding one.

Both ways keep the svg keys typed; `config` is inferred, so `svg="typoo"` is still a type error.

`Svg` and `SvgProvider` are the only components the package exports. The pieces each render type is built out of stay internal, so their props are free to change without a major version — a custom renderer is handed everything it needs as props, so there is nothing to reach past them for.

The svg map itself can be generated from a folder of svg files instead of written by hand; see [Generating the svg map](#generating-the-svg-map).

## Generating the svg map

Instead of declaring the svg map by hand, let the CLI read a folder of svgs:

```sh
npx @obelism/react-svg generate public/svgs --out src/svg-map.ts
```

It walks `public/svgs` recursively and writes one entry per file, keyed by the file's path without the `.svg` extension and with forward slashes — `arrow-back`, `social/x`. The keys are already relative to the folder, so `setupReactSvg({ svgMap, rootFolder: "/svgs" })` loads `social/x` from `/svgs/social/x.svg` without a `path` per entry, and `svg` stays typed against them:

```ts
// src/svg-map.ts — written by the CLI, never edited by hand
// Generated by react-svg generate. Do not edit.

// prettier-ignore
// biome-ignore format: generated
export const svgMap = {
	"arrow-back": { width: 24, height: 24 },
	"social/x": { width: 32, height: 32 },
};
```

Each entry gets the `width` and `height` from the file's own root `<svg>`: its `width` and `height` when both are absolute numbers (`24` or `24px`), otherwise the width and height of its `viewBox`. The output is sorted and holds nothing that depends on where it ran, so committing it gives clean diffs. The two directives above the export keep Prettier and Biome from reformatting it, which would otherwise make `--check` report the committed file as stale.

Add a script to regenerate, and a check to your CI, which fails when the committed file is missing or out of date:

```json
{
	"scripts": {
		"svg-map": "react-svg generate public/svgs --out src/svg-map.ts",
		"svg-map:check": "react-svg generate public/svgs --out src/svg-map.ts --check"
	}
}
```

The map carries no `alt` text — it is generated from filenames, which say nothing about what an svg depicts. Add `alt` text (and any other override, like a `path`) in your own config by spreading the generated entry, without editing the generated file:

```ts
import setupReactSvg from '@obelism/react-svg'
import { svgMap } from './svg-map'

export const { SvgProvider, Svg, config } = setupReactSvg({
    svgMap: {
        ...svgMap,
        logo: { ...svgMap.logo, alt: 'Acme' },
    },
    rootFolder: '/svgs',
})
```

The CLI exits 1 with a message naming every file it could not size — one without a usable `width`/`height` or `viewBox`, or whose root element is not `<svg>` — and writes nothing when it does. It also refuses to overwrite a file at the output path that does not carry the generated header. Run `npx @obelism/react-svg generate --help` for the full usage.

### `--direct`

```sh
npx @obelism/react-svg generate public/svgs --out src/svg-map.ts --direct
```

With `--direct`, the CLI adds an `id` to every entry whose file is safe to reference directly (see [Direct references](#direct-references)): `<use href="/svgs/arrow.svg#icon">` instead of a definitions block entry. **It edits your svg files**: a file whose root `<svg>` has no `id` gets ` id="icon"` inserted directly after `<svg` (or `icon-1`, `icon-2`… when another element already uses the id). Nothing else in the file changes — not its bytes, BOM, line endings or formatting — and a file whose root already has an id matching `/^[A-Za-z_][\w-]*$/` is used as-is and not touched. A generated map looks like:

```ts
export const svgMap = {
	"arrow": { width: 24, height: 24, id: "icon" },
	"logo": { width: 64, height: 64, id: "logo" },
};
```

Without `--direct` the output and behaviour are exactly as before, and no svg file is ever opened for writing.

A file is left alone and without an `id` — it stays on the definitions block — when it cannot be referenced directly safely: anything using `url(#…)` in an attribute or style (gradients, patterns, masks, clip paths, filters fail in WebKit), a `<style>` element, SMIL animation (`animate`, `animateTransform`, `animateMotion`, `set`, `discard`, `mpath`), a `<script>`, a `<foreignObject>`, an `<image>`, an `href`/`xlink:href` that doesn't start with `#`, a doctype with an internal subset, a root id that isn't a usable id or is also used by another element, or a file that isn't valid UTF-8. It must also be well-formed XML with a plain `xmlns="http://www.w3.org/2000/svg"` on the root — the browser parses a directly referenced file as XML, so a missing `xmlns`, an undeclared namespace prefix, a stray `&` or an unclosed tag makes it render blank. Matching works on parsed tags and attributes, so text inside comments or CDATA is ignored, while prefixed element and attribute names (`svg:style`, `xlink:href`) count.

The run computes everything before writing: if any file has an error, neither the map nor any svg is written. Surviving svg files are written atomically, keeping their mode, following symlinks to their target and writing a target reached through two links once; the map is written after them. `--direct --check` writes nothing and fails when the map is stale or a file still needs its `id`.

With `--direct`, the CLI summarises what it did and why each remaining file was left out:

```
react-svg: 3 svg(s) referenced directly, 2 file(s) given an id
react-svg: logo.svg: uses url(#…), which Safari doesn't resolve; stays on the definitions block
```

A second run changes nothing: the ids inserted on the first run are already there.

### `--set`

`--set <name>=<key>[,<key>…]` puts svgs that appear together in one file; see [Sprite sets](#sprite-sets).

## Why?

✨ SVGs are awesome ✨. However using them in React can be a crappy experience without the right tools. Changing every `fill-rule` to `fillRule` is not that fun. And at the same time this adds bundle size and increases the initial document when using SSG or SSG. But sometimes you do need that flexibility for animations. The goal with this library is to load SVGs in the most performant way and giving the flexibility to switch without having to refactor a lot. To keep the API minimal the functionality is also limited, for full control options like [react-svg](https://www.npmjs.com/package/react-svg) might be a better fit.

## Notes

### Security

The `link` and `inline` render types fetch the raw SVG file contents and insert them into the DOM as markup (needed to make `fill`/`stroke` etc. controllable via CSS, and to support `<use>` references). Only point `svgMap` paths / `rootFolder` at SVGs you control and trust (bundled assets, your own CDN) — never at user-uploaded or otherwise untrusted SVG content, since a malicious SVG can include `<script>` tags or event handler attributes. The `external` render type (a plain `<img>`) does not have this risk, since browsers don't execute scripts inside image-loaded SVGs.

### Ids inside an svg

An svg file often declares ids of its own — a gradient, a clip path, a mask — and references them within the same file. Two files that both call one `id="a"` would collide once both are on the page, so an id that its file both declares and references is renamed to a file-scoped one (`_<hash of the url>-a`) when the markup is stored. The rename covers `id` attributes, `url(#…)` and `href="#…"` references, id references in `aria-*` attributes such as `aria-labelledby`, SMIL `begin`/`end` events, and `#id` selectors in a `<style>` block.

Ids a file declares but never references, or only uses in a `<style>` selector, are left alone, so you can still target them from your own CSS or JS when the svg is rendered inline. **Class names inside a `<style>` block are not scoped**: `.a` from one file and `.a` from another share a name. Name your classes per file if that matters to you.

### Preloading critical icons

For the `link` and `inline` types, the SVG content is always fetched over the network before there's anything to paint — so an above-the-fold icon (a logo, a nav icon) can show up empty for a moment on a cold page load while that fetch resolves. Thanks to the internal markup cache, this only affects the *first* time a given icon is requested in a browser session — every later mount of that same icon resolves from cache instantly.

To avoid the empty first paint for a specific icon, warm the browser's HTTP cache before this library requests it, using a preload link tag. Use [`getSvgUrl`](#getsvgurl) to build the `href` so it always matches whatever this library actually fetches, instead of hand-writing (and potentially drifting from) the path yourself:

```tsx
<link rel="preload" as="fetch" crossOrigin="anonymous" href={getSvgUrl('logo')} />
```

The `crossOrigin` attribute is required, even for same-origin paths — `fetch()` always makes a CORS request, and the browser will only reuse a preload for a matching request mode. Without it the preload is fetched but ignored, and this library's `fetch()` call re-requests it.

Under React server components, build the URL in a module *without* `"use client"` so it can actually run during the server render — see [React server components](#react-server-components--nextjs-app-router--waku):

```tsx
// app/svg-config.ts — no "use client"
import setupReactSvg from "@obelism/react-svg"

export const { SvgProvider, Svg, config, getSvgUrl } = setupReactSvg({
	svgMap: { ... },
	rootFolder: "/icons",
})
```

In a React 19 tree — which includes the Next.js App Router — reach for `preload` from `react-dom` rather than rendering the tag yourself. It hoists into `<head>` and deduplicates:

```tsx
// app/layout.tsx
import { preload } from "react-dom"
import { getSvgUrl } from "./svg-config"

export default function RootLayout({ children }: { children: React.ReactNode }) {
	preload(getSvgUrl('logo'), { as: 'fetch', crossOrigin: 'anonymous' })

	return (
		<html>
			<body>{children}</body>
		</html>
	)
}
```

Rendering a `<link rel="preload">` element by hand works too, but React emits the tag **twice** — once hoisted as a resource and once literally — so prefer `preload()` where you have it. (It renders `crossorigin=""`, which is the same anonymous state as `crossorigin="anonymous"`.)

Only do this for a handful of critical, above-the-fold icons — preloading everything defeats the point of `link`/`inline` lazily fetching icons on demand. For a purely instant first paint regardless of caching, `type="external"` (a plain `<img>`) avoids the JS fetch step entirely, since the browser's preload scanner can pick it up on its own.

### Direct references

`type="link"` normally fetches an svg into the definitions block and points a `<use>` at a definition there. Give an entry an `id` — the id that is already on its file's root `<svg>` — and the `<use>` points straight at the file instead: `<use href="/icons/arrow.svg#icon">`.

```tsx
svgMap: {
    arrow: { path: "/icons/arrow.svg", width: 24, height: 24, id: "icon" },
}
```

The browser then loads the file itself, so:

- no JS fetch and no definitions block entry — the `<use>` is in the server-rendered HTML, so the icon paints without waiting for hydration;
- one request per file, and only for files a page actually renders, as with the definitions block;
- the `<use>` can point at the file with no provider above it, and never falls back to an inline render;
- inherited styling still reaches the file's parts: `currentColor`, CSS variables, inherited `fill`, the root's presentation attributes, width/height and the viewBox origin all work.

`npx @obelism/react-svg generate <folder> --out <file> --direct` adds the `id` to every entry that is safe to reference this way, and to the files that lack one; see [Generating the svg map](#generating-the-svg-map).

What it does not do, measured in Chrome 161, Firefox 162 and WebKit 27.2:

- **Nothing that uses `url(#…)`** — gradients, patterns, masks, clip paths, filters — renders in Safari/WebKit, so leave those files on the definitions block.
- **Firefox and WebKit ignore a `<style>` element in the file and don't run SMIL animations.** Chrome runs both.
- **A missing file stays blank.** There is no fetch for the store to retry and nothing logged in development — the browser silently draws nothing for a 404. Use a url you know exists.
- **Cross-origin files are blocked** in all three browsers. The file has to be served from the same origin as the page.
- **No fragment, no render in Firefox.** The `id` must be on the file's root `<svg>`; an id further down the file won't do.
- **`onLoad` is not supported.** Firefox fires no load or error event on a `<use>` pointing at a file. Passing `onLoad` falls back to the definitions block so the callback still fires.
- **Absolute and protocol-relative urls fall back too.** A file behind another origin (`https:` and other schemes, `data:`, or a `//` url) can't be referenced this way, so the entry stays on the definitions block.
- **Page CSS can't select the file's inner parts.** Your stylesheet has no access to anything inside the referenced file — style it through inherited properties and CSS variables, the way you would a shadow DOM. An `inline` render is the one to pick when you need to target inner elements.
- **The file is parsed as strict XML, unlike the fetched path.** The browser parses a directly referenced file as XML; the fetched path goes through a forgiving parser. A missing `xmlns`, a bare `&`, or any other XML error makes a directly referenced file render blank. Leave those files on the definitions block or fix the XML first.

The decision is made per render from the entry, the resolved url and `onLoad`: an entry with an `id` whose url is relative and that is rendered without `onLoad` uses a direct reference. Everything else behaves as before. `inline`, `external` and custom renderers ignore `id`.

### Sprite sets

Svgs that always appear together can share one file and one request. Give each of their entries the same `sprite`, the file's name relative to `rootFolder`:

```tsx
rootFolder: "/icons",
svgMap: {
    "social/x": { width: 24, height: 24, sprite: "nav.sprite.svg?v=1a2b3c" },
    menu: { width: 24, height: 24, sprite: "nav.sprite.svg?v=1a2b3c" },
}
```

`<Svg svg="social/x" />` then renders `<use href="/icons/nav.sprite.svg?v=1a2b3c#social/x">`. The sprite holds one nested `<svg>` per member, with the key as its `id`:

```xml
<svg xmlns="http://www.w3.org/2000/svg">
<svg id="social/x" viewBox="0 0 24 24"><path d="…"/></svg>
<svg id="menu" viewBox="0 0 24 24"><path d="…"/></svg>
</svg>
```

The whole file loads with the first svg that renders, so one file per svg stays the default. Change the query whenever the content changes, so a cached sprite is not used for svgs it does not hold yet.

Use a set for svgs that are nearly always on screen together, such as a header or a navigation. Leave out svgs in overlays or on specific routes, and large ones: the whole file loads with the first svg.

The CLI writes the sprites and the map for you:

```sh
npx @obelism/react-svg generate public/svgs --out src/svg-map.ts --set nav=arrow,menu,social/*
```

`--set <name>=<key>[,<key>…]` can be repeated. A key is an svg's path without `.svg`; `folder/*` takes every svg under that folder, recursively. A name holds letters, digits, `_` and `-`, names can't differ only in case, and an svg can be in one set only. In a shell where `*` is special, quote the flag. A key containing a comma can only be reached through `folder/*`.

Each set is written to `public/svgs/<name>.sprite.svg`, and its members' entries get a versioned url, `sprite: "<name>.sprite.svg?v=1a2b3c4d"`, which changes whenever the content does. Commit the sprites along with the map, and pass the same `--set` flags with `--check`, which fails when a sprite is missing or out of date.

The svg files of the members are never edited, also not with `--direct`, and their entries get no `id`. Only the ids inside the sprite are changed: the root's becomes the key, and the others are prefixed with it. A member has to meet the same conditions as `--direct`, except for the id on its root, and every `#…` link and aria id attribute in it has to name an id in the same file, or it could bind to another member; one that doesn't is left out of the sprite, keeps loading by itself, and is listed with the reason. A generated sprite that no set produces any more is named, not deleted. A `*.sprite.svg` file of your own is an svg like any other, and is never overwritten.

It is a [direct reference](#direct-references), with the same limits. Each svg still needs its own file: it is used by `inline`, `external`, custom renderers and `getSvgUrl`, and by a `link` render with `onLoad` or with an absolute or protocol-relative `rootFolder`. `sprite` wins over `id`, and is ignored without a `rootFolder` or when the sprite's url or the key contains a `#`.

### Types

The package exports its own types. That is the whole list:

| Type | What it is |
| --- | --- |
| `SvgEntry` | One entry in your svg map — dimensions, and optionally a path and alt text |
| `SvgMap` | The declared set of svgs, keyed by name |
| `SvgOptions` | What you pass to `setupReactSvg` / `createSvgConfig`, before defaults |
| `SvgConfig` | The resolved configuration, with defaults filled in |
| `SvgProps` | `Svg`'s props |
| `SvgComponentProps` | `SvgProps` plus the optional `config` prop, for [using `Svg` without a provider](#using-the-components-directly) |
| `SvgProviderProps` | `SvgProvider`'s props |
| `SvgRenderer` | A custom renderer component |
| `SvgRendererProps` | What a renderer receives |
| `SvgRenderMap` | A set of custom renderers, keyed by render type |
| `SvgElement` / `SvgProviderElement` | `Svg` / `SvgProvider` narrowed to one svg map — what `setupReactSvg` hands back |
| `GetSvgUrl` | The `getSvgUrl` returned by `setupReactSvg`, narrowed to one svg map |

Those are generic over your svg map though, so for the components bound to *your* configuration it's easiest to let Typescript read them off:

```ts
const { SvgProvider, Svg } = setupReactSvg({ ... });

export type SvgProps = React.ComponentProps<typeof Svg>;
```

This will then give you the type with all your provided Svg options and custom renderers.

### React server components / NextJS App router / Waku

The components use context and client side fetching, so they're client components. The package ships them as `"use client"` modules, which means you can import and render them straight from a server component — no wrapper module of your own needed:

```tsx
// app/page.tsx — a server component
import { Svg, SvgProvider } from "@obelism/react-svg"
import { svgConfig } from "./svg-config"

export default function Page() {
	return (
		<SvgProvider config={svgConfig}>
			<Svg svg="arrowBack" type="link" />
		</SvgProvider>
	)
}
```

The configuration crosses the server/client boundary as a prop, so it has to be serializable. `svgMap`, `rootFolder` and `namespace` are plain data and pass through fine. A custom renderer is a **component**, so it has to be client code — but declaring one in a `"use client"` module of its own is enough; see [custom renderers under RSC](#custom-renderers-under-rsc).

`createSvgConfig`, `resolveSvgUrl` and `formatSvgPath` are pure and ship outside the client boundary, so they run on either side:

```ts
// app/svg-config.ts — deliberately no "use client"
import { createSvgConfig, resolveSvgUrl } from "@obelism/react-svg"

export const SVG_MAP = { arrowBack: { width: 800, height: 800 } }
export const svgConfig = createSvgConfig({ svgMap: SVG_MAP, rootFolder: "/icons" })
export const getSvgUrl = (svg: keyof typeof SVG_MAP) => resolveSvgUrl(svgConfig, svg)
```

`setupReactSvg` is pure too — it resolves the config and narrows types, and creates nothing — so it belongs in the same server-safe module:

```ts
// app/svg-config.ts — deliberately no "use client"
import setupReactSvg from "@obelism/react-svg"

export const { SvgProvider, Svg, config, getSvgUrl } = setupReactSvg({
	svgMap: { arrowBack: { width: 800, height: 800 } },
	rootFolder: "/icons",
})

// and this now works during a server render:
// <link rel="preload" as="fetch" href={getSvgUrl("arrowBack")} />
```

#### Custom renderers under RSC

A custom renderer does need to be client code — but only the renderer does, not the config that names it. Declare it in its own `"use client"` module and import it into the server-safe config: what the config holds is then a client reference, which crosses the boundary the way any other client component does.

```tsx
// app/FramedSvg.tsx
"use client"

import type { SvgRendererProps } from "@obelism/react-svg"

import type { SVG_MAP } from "./svg-config"

export const FramedSvg = ({ url, alt }: SvgRendererProps<typeof SVG_MAP>) => (
	<span className="frame">
		<img src={url} alt={alt} />
	</span>
)
```

```ts
// app/svg-config.ts — still no "use client"
import setupReactSvg from "@obelism/react-svg"

import { FramedSvg } from "./FramedSvg"

export const SVG_MAP = { arrowBack: { width: 800, height: 800 } }

export const { SvgProvider, Svg, config, getSvgUrl } = setupReactSvg({
	svgMap: SVG_MAP,
	rootFolder: "/icons",
	svgRenderers: { framed: FramedSvg },
})
```

So one config module can serve the whole application: `getSvgUrl` still runs during a server render, the svg map stays out of the client bundle, and `<Svg svg="arrowBack" type="framed" />` type checks and renders from a server component. Defining the renderer inline in the config — rather than importing it — is what would force the whole module to be client code.

Do **not** re-export `getSvgUrl` from a `"use client"` module and call it in a server component. Every export of such a module becomes a client reference, and calling one during a server render throws (`It is not possible to invoke a client function from the server`). Keep the URL helpers in a server-safe module, as above. This was the main thing v2 made impossible.

Two providers that share a `namespace` also share their `<defs>` ids, so give each configuration its own [`namespace`](#namespace) when you use more than one in a page.

This is exercised end to end in [`examples/next`](examples/next) and [`examples/waku`](examples/waku) — each of which runs on a single config module.

## Migrating to v3

v3 stops generating components. `setupReactSvg` used to build a new `Svg` and `SvgProvider` around your configuration; now it hands back the package's own components with their types narrowed. That is what lets this package own its `"use client"` boundary instead of pushing it into your code — and it is why `getSvgUrl` finally works during a server render.

For most applications the upgrade is two lines.

### 1. Pass the config to the provider

Nothing is closed over on your behalf any more, so the provider needs the config:

```diff
- export const { SvgProvider, Svg } = setupReactSvg({ svgMap })
+ export const { SvgProvider, Svg, config } = setupReactSvg({ svgMap })

- <SvgProvider>{children}</SvgProvider>
+ <SvgProvider config={config}>{children}</SvgProvider>
```

The provider no longer accepts `svgMap` / `rootFolder` / `namespace` / `svgRenderers` as separate props. Build a config with `createSvgConfig` and pass that instead.

### 2. Drop `"use client"` from your config module

If you added it only so `setupReactSvg` could be called, remove it — the module is now plain data and a server component can import from it. That holds even if it declares custom renderers, as long as you move them out; see the next step.

### 3. Move custom renderers into a client module

A renderer is a component, so it has to be client code — but it can live in a `"use client"` module of its own, which the config then imports. That keeps the config module server-safe. Defining renderers inline in the config makes the whole module client code instead. React will tell you if you get this wrong, but the error names serialization rather than renderers, so it is worth knowing up front — see [custom renderers under RSC](#custom-renderers-under-rsc).

### 4. `idPrefix` is now `namespace`

```diff
  setupReactSvg({
    svgMap,
-   idPrefix: '🦦',
+   namespace: '🦦',
  })
```

⚠️ **This is the one change that can pass silently.** In TypeScript the old key is an excess property and you get a compile error pointing straight at it. In JavaScript nothing is raised at all: the unknown option is ignored, the namespace falls back to its default, and every generated `<defs>` id changes. Anything referencing those ids from outside the library — stylesheets, end-to-end selectors, snapshots — breaks with nothing pointing at the cause. Grep for `idPrefix` before upgrading.

### 5. Renamed and removed types

⚠️ **`SvgConfig` changed meaning.** In v2 it named a single entry in your svg map; in v3 it names the whole resolved configuration. The per-entry type is now `SvgEntry`. Code annotated `SvgConfig` still compiles against a different shape than you wrote it for, so check every use.

| v2 | v3 |
| --- | --- |
| `SvgConfig` (one entry) | `SvgEntry` |
| `SetupReactSvgArgs` | `SvgOptions` |
| `svgData` prop on renderers | `entry` |
| `folder` prop on renderers | `url`, already resolved |

`SvgProviderProps` also lost its second type parameter — renderers come from the config now, not from props — so `SvgProviderProps<Map, RenderMap>` becomes `SvgProviderProps<Map>`.

Three exports are gone outright: `SvgElementArgs`, `SvgGroup` and `SvgGroupProps`. `SvgGroup` was a type, not a component — the component behind it was never exported.

Everything else v2 exported is still exported. The internals v3 is built out of — the base element, the three render-type implementations, the group that fetches markup, the id and viewbox helpers, the config context and its hook — are new modules that were never part of the public surface, so there is nothing to migrate there. See [ADR-0003](docs/adr/0003-leaf-components-stay-internal.md) for why they stay internal. Custom renderers are handed everything they need as props, so there should be nothing to reach past `Svg` and `SvgProvider` for. If you were relying on something that is gone, please open an issue — the absence is deliberate, but the list can grow.

## Dependencies

- [react](https://www.npmjs.com/package/react) - For the JSX runtime, hooks and context. Any version from 17 up

The svg markup cache and linked set are the library's own, held in a small internal store. Nothing else is required — an app's own `SWRConfig` fetcher no longer answers this library's reads.

## License

[MIT](LICENSE).
