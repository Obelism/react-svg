---
title: Render types
seoTitle: "Link, inline or external: render types in React SVG"
description: What each of the three render types puts on your page, and when to pick which.
order: 2
---

The `type` prop decides how an SVG gets on the page. The default is `link`.

```tsx
<Svg svg="bag" />
<Svg svg="bag" type="inline" />
<Svg svg="bag" type="external" />
```

## Which one to pick

| You want | Use |
| --- | --- |
| The same icon in many places, in the colour of the text | `link` |
| To style or animate parts inside the SVG | `inline` |
| A picture that keeps its own colours, such as an illustration or a logo | `external` |

| What you get | `link` | `inline` | `external` |
| --- | --- | --- | --- |
| Element on the page | `<svg>` with `<use>` | `<svg>` with the file inside | `<img>` |
| Copies of the markup | One, shared | One for each use | None |
| `currentColor` and CSS variables | Yes | Yes | No |
| CSS selectors for inner parts | No | Yes | No |
| Shows before JavaScript runs | Only as a [direct reference](/docs/direct-references) | No | Yes |

## Link

The library fetches the file once and puts its markup in a hidden SVG, the definitions block, which the provider renders. Every place you use the icon points at it.

```xml title="Two bags on the page"
<svg width="0" height="0" aria-hidden="true">
  <defs>
    <g id="_RI-bag"><!-- your file --></g>
  </defs>
</svg>

<svg viewBox="0 0 24 24"><use x="0" y="0" href="#_RI-bag"></use></svg>
<svg viewBox="0 0 24 24"><use x="0" y="0" href="#_RI-bag"></use></svg>
```

The server renders the outer `<svg>` and `<use>`. The icon appears when the file has loaded in the browser.

An entry with an `id` or a sprite set can skip all of this: the `<use>` points straight at the file and the browser loads it. That is a [direct reference](/docs/direct-references).

```xml title="A direct reference"
<svg viewBox="0 0 24 24"><use x="0" y="0" href="/svgs/bag.svg#icon"></use></svg>
```

## Inline

The file's markup goes right where you use it, so your CSS can reach every part.

```xml title="One inline bag"
<svg viewBox="0 0 24 24">
  <g><!-- your file --></g>
</svg>
```

```css
.status-icon path:first-child {
	opacity: 0.4;
}
```

The file is fetched once, however often you use it. The markup is copied for every use, so a long list of inline icons makes a large page.

## External

An image element that points at the file. The browser loads and draws it like any picture.

```xml title="One external bag"
<img src="/svgs/bag.svg" alt="" loading="lazy" style="aspect-ratio:24/24;position:relative">
```

The aspect ratio comes from the svg map, so the space is kept while the file loads. Images load lazily. Pass `loading="eager"` for an image at the top of the page.

```tsx
<Svg svg="logo" type="external" loading="eager" alt="Acme" />
```

Your CSS cannot reach inside an image: `currentColor` in the file does not take the colour of your text.

## Your own render type

Add a renderer to draw an SVG another way, for example with a frame around it. See the [API](/docs/api#custom-renderers).
