# A link render can reference a file directly

A `type="link"` render always goes through the definitions block: the provider
fetches the svg, adds its markup to the hidden block, and each usage is a
`<use>` pointing at an id in there. That serves one copy of the markup to many
places on screen with inherited styling, but it costs a JS fetch and a
hydration-dependent definitions block before anything is on screen, even
though the browser could load the svg file itself.

It can, when the file's root `<svg>` carries an `id`. `<use href="/icons/arrow.svg#icon">`
makes the browser load the file and `currentColor`, CSS variables, inherited
`fill`, the root's presentation attributes, width/height and the viewBox
origin all still work. Measured in Chrome 161, Firefox 162 and WebKit 27.2:
works in all three, 50 uses make 1 request.

We decided an svg entry may declare that `id`. A link render with such an
entry, a relative url and no `onLoad` uses an internal `DirectSvg` adapter
instead of `LinkedSvg`: a `BaseSvg` around a `<use>` whose href is the file url
followed by `#` and the id, nothing else. It needs no provider, so it takes
precedence over the no-provider inline fallback. The decision lives in one pure
helper (`src/_shared/canReferenceDirectly.ts`), which also declines a url that
already has a fragment, one that trims or normalises to an absolute url
including `//`, `\\` and `/\`, or one a browser would resolve cross-origin.
Inline, external and consumer renderers ignore `id`; the entry's `id` never
reaches a DOM element, while an `id` prop on `<Svg>` still lands on the outer
`<svg>`.

## What did not work in the measurements

- **WebKit fails on anything using `url(#…)`** — gradients, patterns, masks,
  clip paths, filters — so those files must stay on the definitions block.
- **Firefox and WebKit ignore a `<style>` element in the file**, and don't run
  SMIL animations. Chrome runs both.
- **Firefox renders nothing without a fragment**, so the root needs an `id`.
- **Cross-origin is blocked in all three**, hence the fallback for absolute,
  `data:` and `//` urls.
- **Firefox fires no load/error event on `<use>`**, so `onLoad` can't be
  supported on a direct reference. Passing one falls back to the definitions
  block, where it fires as before.
- **Page CSS can't select the file's inner parts.** Only inherited properties
  and CSS variables cross the boundary.
- **The file is parsed as strict XML.** The browser parses a directly referenced
  file as XML, not as the forgiving HTML parser the fetched path goes through:
  a missing `xmlns` or a bare `&` makes it blank. Set `id` only on files that
  are well-formed XML.

## Consequences

- The CLI's `--direct` flag opts entries in: it adds `id` to every entry whose
  file is safe to reference this way, including the id attribute on files that
  have none.
- A direct reference bypasses the store entirely: no retry on a failed load and
  no development error. A missing file is a blank `<use>`, as in an `<img>`.
- A direct reference leaves no linked-set entry and no id in the definitions
  block. A second render of the same key that does need the block (with
  `onLoad`) still works; it just fetches.
- The `id` stays on the outer `<svg>` only when the caller passes one. An
  entry `id` is never spread onto the element.
