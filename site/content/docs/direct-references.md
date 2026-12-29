---
title: Direct references
seoTitle: Server-rendered SVG icons with direct references
description: Point a link SVG straight at its file, so it shows without waiting for JavaScript.
order: 7
---

A `link` SVG normally waits for JavaScript to fetch its file. A direct reference points the `<use>` at the file itself, so the browser loads it from the server's HTML.

```xml
<svg viewBox="0 0 24 24"><use x="0" y="0" href="/svgs/bag.svg#icon"></use></svg>
```

There is no definitions block entry and no fetch by the library. Colours still come from your CSS through `currentColor` and CSS variables.

## Turn it on

```sh
npx @obelism/react-svg generate public/svgs --out src/svg-map.ts --direct
```

This adds an `id` to each entry whose file is safe to use this way. Keep `--direct` on every later run, `--check` included, or the ids are removed again.

> [!WARNING]
> It also edits your SVG files. A file without an id on its `<svg>` element gets one, such as `id="icon"`. Nothing else in the file changes.

```ts title="src/svg-map.ts"
export const svgMap = {
	"bag": { width: 24, height: 24, id: "icon" },
}
```

You can also write the `id` in the map yourself. It must be the id on the file's `<svg>` element.

## Files that are left out

The command keeps a file on the definitions block, and says why, when it has:

- a `url(#…)` value, as used by gradients, patterns, masks, clip paths and filters
- a `<style>` element, or animation elements such as `<animate>`
- a `<script>`, `<foreignObject>` or `<image>` element
- a link to anything outside the file
- XML errors, or no `xmlns="http://www.w3.org/2000/svg"`
- an id that cannot be used, or that another element already has
- an encoding other than UTF-8, or a doctype with its own declarations

## Limits per browser

Measured in Chrome 161, Firefox 162 and WebKit 27.2.

| In the file | Chrome | Firefox | Safari (WebKit) |
| --- | --- | --- | --- |
| `currentColor`, CSS variables, inherited `fill` | Works | Works | Works |
| `<style>` element inside the file | Applied | Ignored | Ignored |
| SMIL animation | Runs | Does not run | Does not run |
| File on another origin | Blocked | Blocked | Blocked |

Safari also does not render anything that uses `url(#…)`, such as a gradient or a mask. Firefox renders nothing when the URL has no `#id`.

In every browser:

- A missing file stays blank. Nothing is retried or logged.
- Your CSS selectors cannot reach the parts inside the file.
- The file is read as strict XML. An error such as a bare `&` makes it blank.

## When the library falls back

The SVG loads as a normal `link` instead when:

- you pass `onLoad`, because Firefox reports no load for a `<use>` of a file
- the URL is absolute or starts with `//`
- the entry has no `id` and no sprite set

`inline`, `external` and your own renderers ignore the `id`.
