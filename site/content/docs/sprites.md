---
title: SVG sprites
seoTitle: SVG sprites in React
description: Put SVGs that appear together in one file, so that one request brings them all.
order: 8
---

By default each SVG has its own file. A sprite set puts some of them in one file.

```sh
npx @obelism/react-svg generate public/svgs --out src/svg-map.ts --set nav=arrow,menu,social/*
```

This writes `public/svgs/nav.sprite.svg` and points the entries of those SVGs at it.

```ts title="src/svg-map.ts"
export const svgMap = {
	"arrow": { width: 24, height: 24, sprite: "nav.sprite.svg?v=1a2b3c4d" },
	"menu": { width: 24, height: 24, sprite: "nav.sprite.svg?v=1a2b3c4d" },
}
```

You render them as before.

```tsx
<Svg svg="menu" />
```

```xml title="What that renders"
<svg viewBox="0 0 24 24"><use x="0" y="0" href="/svgs/nav.sprite.svg?v=1a2b3c4d#menu"></use></svg>
```

The `v` in the URL changes when the content changes, so a browser never uses an old sprite for new SVGs.

## When to group

Group SVGs that are nearly always on screen together, such as the icons of a header or a navigation.

Keep these on their own:

- icons that only show in a menu, a dialog or one route
- large files, because the whole sprite loads with the first SVG you render

## The flag

`--set <name>=<key>[,<key>…]` can be repeated.

- A key is the file's path without `.svg`.
- `folder/*` takes every SVG under that folder, subfolders included.
- A name holds letters, digits, `_` and `-`.
- An SVG can be in one set only.

Quote the flag if your shell treats `*` as special.

Two names cannot differ only in upper and lower case.

Commit the sprites with the map. Pass the same `--set` flags on every run, also with `--check`, which fails when a sprite is missing or out of date.

## Limits

A sprite is a [direct reference](/docs/direct-references), with the same browser limits. A file that cannot be in a sprite is left out, keeps loading by itself, and is listed with the reason.

Your own files are not edited. They are still used by `inline`, `external`, custom renderers, `getSvgUrl` and by `link` with `onLoad`.

The `sprite` field needs `rootFolder`, and a relative one.
