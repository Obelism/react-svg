# Svgs can share a sprite file

A direct reference (see [ADR-0006](./0006-link-can-reference-a-file-directly.md))
makes one request per file. Svgs that always appear together — the icons in a
header or a navigation — then cost a request each, although none of them is ever
needed without the others.

A `<use>` can point at a nested svg inside a shared file,
`<use href="/icons/nav.sprite.svg?v=1a2b3c#social/x">`. Measured in Chrome 161,
Firefox 162 and WebKit 27.2: it works in all three, with one request for the
file. Keys with `/`, `.`, `-`, spaces, leading digits and non-ASCII characters
work as fragments, as do nested svgs with width/height, a viewBox origin, root
presentation attributes, `currentColor` and an internal `<use href="#…">`.

We decided an svg entry may declare a `sprite`: the file name relative to
`rootFolder`, extension and optional query included. A link render then points
at that file with the svg's key in the map as the fragment, under the same
conditions as any direct reference. `sprite` wins over `id`; when it can't be
used, the entry's own file is used as if there were no `sprite`.

## Why it is opt-in

A sprite loads all its svgs as soon as one of them renders. That front-loads
whatever the page does not show, and only the author knows which svgs are nearly
always on screen together. One file per svg therefore stays the default.

## Why the version is in the url

A sprite's content changes when any one of its svgs does, while its name does
not. A cached copy lacking a newly added svg would render it blank, so the url
carries the version of the content. It is part of the `sprite` value: the
library adds nothing to it.

## Consequences

- An entry keeps its own file. `inline`, `external`, custom renderers,
  `getSvgUrl` and every fallback of the link render use it, so a member of a
  sprite exists twice.
- A sprite needs a `rootFolder`; without one it is ignored.
- A key, `rootFolder` or `sprite` containing `#` can't form the url, so the
  `sprite` is ignored too.
- What doesn't work in a directly referenced file doesn't work in a sprite
  either, and ids have to be unique across the whole file.
- The CLI's `--set` flag writes the sprites. It renames ids at the positions its
  xml reader found them, so the rest of each svg is copied as written, with line
  endings as LF. An svg referring to an id it doesn't hold is left out, as the
  reference could bind to another member.
