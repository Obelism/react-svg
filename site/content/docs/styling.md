---
title: Styling and accessibility
seoTitle: Style SVG icons in React with CSS
description: Change colours and sizes with CSS, and give each SVG the right text for screen readers.
order: 5
---

## Take the colour of the text

Write `currentColor` in the file where the text colour should go.

```xml title="public/svgs/bag.svg"
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
  <path d="M6 8h12l1 13H5z" />
</svg>
```

Now the icon follows `color`.

```css
.button {
	color: rebeccapurple;
}
```

A fixed colour in the file, such as `fill="#000"`, wins over the colour you set on the outside. Replace it with `currentColor`.

## Use more than one colour

CSS variables reach into the SVG. Set them in a `style` attribute in the file.

```xml title="public/svgs/bag.svg"
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
  <path style="fill: var(--bag-handle, currentColor)" d="M9 8V6a3 3 0 0 1 6 0v2h-2V6h-2v2z" />
  <path d="M6 8h12l1 13H5z" />
</svg>
```

```css
.cart {
	--bag-handle: #d4821e;
}
```

## Set the size

The `<svg>` gets a `viewBox` from the svg map and no width or height. Set one with CSS and the other follows.

```css
.icon {
	width: 1.25rem;
	height: auto;
}

/* As large as the text around it */
.inline-icon {
	width: 1em;
	height: 1em;
}
```

```tsx
<Svg svg="bag" className="icon" />
```

`className`, `style`, `data-*` and event handlers are passed to the element that is rendered.

## What you can style per render type

| What you can style | `link` | `inline` | `external` |
| --- | --- | --- | --- |
| Size | Yes | Yes | Yes |
| `color` through `currentColor` | Yes | Yes | No |
| CSS variables | Yes | Yes | No |
| Selectors for inner parts | No | Yes | No |
| Change one use and not the others | Colour and variables | Everything | Size and whole-image effects |

With `link`, a `<use>` shows a copy that your selectors cannot reach. Use `inline` when you need to target a part of the SVG.

```css
.spinner circle {
	transform-origin: center;
	animation: spin 1s linear infinite;
}
```

```tsx
<Svg svg="spinner" type="inline" className="spinner" />
```

With `link` and `inline`, a `<style>` element inside a file applies to your whole page. See [styles in a file](/docs/security#styles-in-a-file).

## Accessibility

Decide for each SVG: does it say something, or is it decoration?

### Decoration

The text next to it already says what it means. Hide the SVG from screen readers.

```tsx
<button type="button">
	<Svg svg="bag" aria-hidden="true" />
	Add to bag
</button>
```

A button with only an icon needs its name on the button.

```tsx
<button type="button" aria-label="Open your bag">
	<Svg svg="bag" aria-hidden="true" />
</button>
```

### Meaning

Give it `alt` text. With `link` and `inline` this becomes a `<title>` in the SVG, and `role="img"` makes screen readers treat it as one image.

```tsx
<Svg svg="bag" alt="Items in your bag" role="img" />
```

With `external` the text is the `alt` of the image.

```tsx
<Svg svg="logo" type="external" alt="Acme" />
```

### Alt text in the svg map

An entry can carry its own `alt`, used wherever you pass none.

```ts title="src/svg-config.ts"
import setupReactSvg from "@obelism/react-svg"

import { svgMap } from "./svg-map"

export const { Svg, SvgProvider, config } = setupReactSvg({
	svgMap: {
		...svgMap,
		logo: { ...svgMap.logo, alt: "Acme" },
	},
	rootFolder: "/svgs",
})
```

> [!NOTE]
> `alt=""` removes the text of the entry for that one use. With `link` and `inline`, add `aria-hidden="true"` to hide the SVG from screen readers.
