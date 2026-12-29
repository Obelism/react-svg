---
title: SVGR alternative
seoTitle: An SVGR alternative that keeps your SVGs as files
description: How React SVG differs from SVGR, when SVGR is the better choice, and how to move over.
order: 9
---

[SVGR](https://react-svgr.com/) turns each SVG file into a React component. React SVG keeps the files as they are and renders them by name.

## The difference

| Topic | React SVG | SVGR |
| --- | --- | --- |
| You write | `<Svg svg="bag" />` | `<BagIcon />` |
| Your SVGs live | In files the browser loads | In your JavaScript |
| Build setup | A command you run, no build plugin | A build plugin, or a command that writes components |
| Before JavaScript runs | [Direct references](/docs/direct-references) and `external` show | The SVG is in server-rendered HTML |
| Styling | Colour and CSS variables; all parts with `inline` | Props and CSS on every element |
| Optimising | Your files stay as they are | With SVGO |
| React Native | No | Yes |

## When SVGR is better

Stay with SVGR when:

- every icon must be in the first HTML without another request
- you build for React Native
- you change parts of the SVG with React props
- you want your SVGs optimised while you build
- you have a handful of icons and components are fine

## Move from SVGR

### 1. Put the files in a public folder

For example `public/svgs`.

### 2. Generate the map and create the config

```sh
npm install @obelism/react-svg
npx @obelism/react-svg generate public/svgs --out src/svg-map.ts
```

Then follow [getting started](/docs/getting-started#create-the-config).

### 3. Replace the imports

```diff
- import BagIcon from "./bag.svg"
+ import { Svg } from "./svg-config"

- <BagIcon className="icon" />
+ <Svg svg="bag" className="icon" />
```

Add `<SvgProvider config={config}>` around your app once.

### 4. Replace options you relied on

| With SVGR | With React SVG |
| --- | --- |
| `replaceAttrValues` to `currentColor` | Write `currentColor` in the file |
| `icon`, for a size of `1em` | `width: 1em; height: 1em` in CSS |
| `titleProp` and `title` | The `alt` prop |
| `svgProps` with `role="img"` | The `role` prop |

### 5. Remove the plugin

Take the SVGR loader or plugin out of your build, along with the type declarations for `.svg` imports.

> [!NOTE]
> SVGR's command and webpack loader run SVGO by default; `vite-plugin-svgr` does not. If you relied on it, optimise the files once before you generate the map.
