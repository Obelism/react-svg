# Changelog

## Unreleased

### Changed

- **Id scoping costs 2.4–28× less, byte for byte.** A fetched svg's ids are
  renamed only after two cheap scans confirm the file declares an `id` and
  holds something that can reference one, so the common icon — no ids at all
  — skips the walk entirely, and a file with ids but no references (a Figma
  export, a sprite file) skips it too. Per tag, one scan decides whether the
  tag can matter at all. Measured on the fixtures in `tests/bench/`: a 232KB
  illustration with gradients and references scopes in 0.7ms where it took
  4.5ms, a 109KB sprite file in 69µs where it took 1.2ms, a Figma export in
  31µs where it took 0.6ms, and a plain icon in under a microsecond where it
  took 26µs; the smallest icon that renames improves 2.4×. The output is
  unchanged — pinned by a differential fuzz against the previous
  implementation (`tests/fuzzScopeSvgIds.test.ts`) as well as the existing
  suite.
- **`react-svg generate --direct` parses and plans each file about 20–30%
  faster.** The strict XML reader scans by character code instead of
  allocating a string per character, and the direct-reference planner no
  longer rebuilds its regexes per attribute. Measured on the fixture in
  `tests/bench/readXml.bench.ts`: readXml 98µs → 68µs per 4.4KB file,
  planDirectSvg 255µs → 201µs. Parsing is unchanged, verified by the existing
  suite.

## 3.2.2

### Fixed

- **An svg whose viewBox does not start at `0 0` is no longer shifted out of
  view.** The file's own origin is applied by the browser, so the entry's `x` and
  `y` were applied on top of it. A non-zero `x`/`y` no longer affects the
  built-in render types; custom renderers still receive it.
- **The default import is callable under `moduleResolution: "NodeNext"`.** ESM
  consumers now get their own type declarations, where they used to get TS2349.
- **`alt=""` overrides the entry's `alt`**, marking that usage as decorative.
- **A `ref` on a `type="external"` svg reaches the `<img>` on React 19**, cleanup
  functions included.
- **`onLoad` no longer fires for a `type="external"` image that had already
  failed to load when it mounted.**
- **Two files that use the same id for their `<title>` keep their own accessible
  name.** An id referenced only by an `aria-*` attribute such as
  `aria-labelledby`, or by an animation's `begin`/`end`, is now renamed per file
  like the others. CSS or JS that selects such an id has to stop relying on it.

### Changed

- The package declares `"sideEffects": false`, so bundlers can drop the parts you
  don't import.

## 3.2.1

### Fixed

- **A page no longer goes blank in Vite's dev server when this package is
  excluded from the dependency optimizer.** The `use-sync-external-store` shim
  is CommonJS, and unbundled it threw `module is not defined` in the browser.
  The package now uses React's own `useSyncExternalStore`, with a small
  fallback for React 17, so `react` is its only dependency. If you added
  `"@obelism/react-svg > use-sync-external-store/shim"` to
  `optimizeDeps.include`, remove it.

## 3.2.0

### Added

- **A `type="link"` svg can point straight at its file.** Give an svg entry an
  `id` — the id that is on its file's root `<svg>` — and the `<use>` is
  `<use href="/icons/arrow.svg#icon">` instead of a definition id in the
  definitions block. The browser loads the file itself: no JS fetch, no
  definitions block entry, the reference is in the server-rendered HTML, and the
  browser still makes one request per file, only for files a page renders.
  Opt-in per entry; `inline`, `external` and custom renderers ignore `id`. It
  falls back to the definitions block when the url is absolute or
  protocol-relative, or when `onLoad` is passed (Firefox fires no load event on
  such a `<use>`). Not usable for files that rely on `url(#…)` — gradients,
  patterns, masks, clip paths, filters fail in WebKit — or on a `<style>`
  element or SMIL animation (ignored in Firefox and WebKit); a missing file
  stays blank with nothing logged, and the file must be same-origin. A directly
  referenced file is parsed as strict XML — a missing `xmlns` or a bare `&`
  makes it blank. See [Direct references](./README.md#direct-references) and
  [ADR 0006](./docs/adr/0006-link-can-reference-a-file-directly.md).
- **`react-svg generate --direct`** opts entries into [direct
  references](./README.md#direct-references): it adds `id` to every entry whose
  file is safe to reference straight away, and **edits your svg files** to insert
  ` id="icon"` after `<svg` where the root has none (nothing else in the file
  changes). Files that can't be referenced directly — `url(#…)`, `<style>`,
  SMIL, `<script>`, `<foreignObject>`, `<image>`, external `href`, a doctype
  subset, invalid UTF-8, or anything that isn't well-formed XML with a plain
  `xmlns` on the root — are left untouched and get no `id`. It prints a
  summary with the reason for each file left out, is idempotent, and with
  `--check` fails when the map is stale or a file still needs its id. Without
  the flag nothing changes.
- **[Sprite sets](./README.md#sprite-sets).** An svg entry can name a `sprite`,
  a file in `rootFolder` it shares with other svgs. A `type="link"` svg then
  renders `<use href="/icons/nav.sprite.svg?v=1a2b3c#social/x">`, with the key
  as fragment, so svgs that appear together cost one request. Opt-in: a sprite
  loads all its svgs as soon as one renders. `sprite` wins over `id`; the other
  render types and every fallback use the svg's own file. See
  [ADR 0007](./docs/adr/0007-svgs-can-share-a-sprite-file.md).
- **`react-svg generate --set <name>=<key>[,<key>…]`** writes
  `<folder>/<name>.sprite.svg` from those svgs and gives their entries a
  versioned `sprite` url; `folder/*` takes a whole folder, and the flag can be
  repeated. Members' svg files are never edited. A member that can't be
  referenced directly safely is left out and listed with the reason, `--check`
  fails on a missing or stale sprite, and a user's own `*.sprite.svg` is neither
  skipped nor overwritten. See [Sprite sets](./README.md#sprite-sets).

## 3.1.0

### Added

- **`react-svg generate`**, a CLI that writes the svg map from a folder of
  svg files. It walks the folder recursively, keys each entry by its path
  without the `.svg` extension (`arrow-back`, `social/x`) and takes the
  dimensions from the file's root `<svg>` — its absolute `width`/`height`, or
  else its `viewBox`. The output is sorted and deterministic, so
  `--check` can verify a committed map in CI. Entries carry no `alt` text; add
  it by spreading the generated map in your own config. Nothing about loading
  or rendering svgs changes, and the library's exports are untouched.

### Changed

- **SWR is gone; svg markup and the linked set live in an internal store.**
  An application-level `<SWRConfig value={{ fetcher }}>` used to be called for
  this library's internal keys and its JSON answer overwrote the linked set, so
  linked svgs vanished from the definitions block. The store now fetches,
  caches and retries on its own. `swr` is no longer a peer dependency, and
  `use-sync-external-store` is a regular dependency so React 17 keeps working.
  No API changes: same exports, same props, same definition ids.

### Fixed

- **A `type="link"` svg rendered with only a `config` prop shows its svg.** With
  no provider, or one whose namespace differs or whose svg map lacks the key
  or points it at another file, it used to render an empty `<svg>`; it now falls back to an inline render,
  which is what the provider-less escape hatch promised. Same-config providers
  are unaffected.
- **A 200 that is an HTML document is never injected as svg markup.** An SPA
  fallback or login page served for a missing svg file used to be inserted into
  the definitions block or the inline svg. A body that starts with a doctype or
  an `<html>` tag now fails without a retry; bare svg fragments are unaffected.
- **Ids inside different svg files no longer collide.** An id that a file both
  declares and references — gradients, masks, clip paths, filters — is renamed
  per file when the markup is stored. Unreferenced ids are untouched. Class
  names in `<style>` blocks are not scoped. ⚠️ CSS or scripts that target an
  id the file also references itself have to follow the new name.
- **An `onLoad` that sets state no longer loops.** The link and external
  renders re-fired `onLoad` on every render when the callback changed identity,
  and an external render could fire it twice, once from `complete` and once
  from the load event. All three render types now fire `onLoad` once per svg,
  and again when the svg changes.

## 3.0.2

### Fixed

- **A failed svg request is no longer injected as markup.** When an svg
  returned a 404 or any other non-2xx response, the body of the error page was
  inserted into the definitions block or the inline svg. Failed svgs now stay
  empty, and a linked svg's `onLoad` doesn't fire. Most 4xx responses are not
  retried. Network errors, 5xx, 408 and 429 still are.
- **Gradients, masks and clip paths work in linked svgs.** The definitions
  block was hidden with `display: none`, and browsers then drop the paint
  servers inside it. It is now hidden by giving it zero size and absolute
  positioning, with no pointer events.
- **An inline svg's `onLoad` fires once its markup has arrived.** It used to
  fire on mount, before the svg was fetched. It fires again if the same `<Svg>`
  switches to another svg, and passing a new `onLoad` on every render no
  longer matters.
- **No empty `<title>`.** An svg without alt text, from its svg map entry or
  the `alt` prop, now renders no `<title>` at all. Pass `aria-hidden` to hide
  a decorative svg from assistive tech.
- **`xml:space="preserve"` is no longer set** on rendered svgs. ⚠️ The attribute
  was inherited by the svg's contents, so an svg whose `<text>` depends on runs
  of spaces or line breaks must now declare `xml:space="preserve"` (or
  `white-space: pre`) itself. Svgs made only of shapes are unaffected, and most
  exported files that contain text declare it already.

## 3.0.1

### Fixed

- **Pages with hundreds of distinct linked svgs no longer stall.** Each
  `type="link"` svg added itself to the linked set from a stale copy, so only
  one svg joined per commit and every commit re-rendered every linked svg on
  the page. Each one also subscribed to the whole set and deep-compared it on
  every write. Under `next dev`, 250 distinct linked svgs took over two
  minutes to settle; they now take under a second. No API changes.

## 3.0.0

The library now owns its `"use client"` boundary. `setupReactSvg` no longer
generates components, so your configuration module stays server-safe: the pure
helpers run during a server render, and the svg map is no longer pulled into
the client bundle just by being configured.

Preloading a critical svg from a server-rendered `<head>` works now. It could
not in v2 — `getSvgUrl` was necessarily a client reference, and calling one
during a server render throws.

See [Migrating to v3](./README.md#migrating-to-v3) for the upgrade.

### Breaking

- **`<SvgProvider>` requires a `config` prop.** Nothing is closed over on your
  behalf any more. Take `config` from `setupReactSvg`, or build one with
  `createSvgConfig`.
- **The provider no longer accepts loose options.** `svgMap`, `rootFolder`,
  `namespace` and `svgRenderers` are no longer props. This also removes two
  defects: an inline svg map produced a new config identity on every render and
  re-rendered every svg beneath the provider, and omitting every option
  silently produced an empty svg map that only failed at render time.
- **⚠️ `idPrefix` is renamed to `namespace`** — the one break that can pass
  unnoticed. TypeScript reports the old key as an excess property, but
  JavaScript silently ignores it: the namespace reverts to its default and every
  generated `<defs>` id changes, breaking anything that references those ids
  from outside the library. Grep for `idPrefix` before upgrading.
- **Custom renderers must be client code.** A renderer is a component, so it
  needs a `"use client"` module — but its own module is enough. The config that
  imports it stays server-safe, which is what lets one config module serve an
  entire RSC application.
- **⚠️ `SvgConfig` changed meaning.** It named a single svg map entry in v2 and
  names the whole resolved configuration in v3; the per-entry type is now
  `SvgEntry`. Code annotated `SvgConfig` keeps compiling against a different
  shape than it was written for.
- **Type renames.** `SetupReactSvgArgs` → `SvgOptions`. The renderer prop
  `svgData` → `entry`, and `folder` → `url`, already resolved.
- **`SvgProviderProps` lost its second type parameter.** Renderers come from the
  config rather than from props, so `SvgProviderProps<Map, RenderMap>` becomes
  `SvgProviderProps<Map>`.
- **Removed exports:** `SvgElementArgs`, `SvgGroup` and `SvgGroupProps`.
  `SvgGroup` was a type; the component behind it was never exported.

### Added

- `setupReactSvg` returns the resolved `config` alongside the components.

### Changed

- `setupReactSvg` creates nothing at runtime. It returns this package's own
  `Svg` and `SvgProvider`, narrowed to your svg map — which is what keeps them
  addressable as client references across the RSC boundary.

### Unchanged

- Rendering behaviour. Svg content is still fetched and inserted on the client
  after hydration; the `<defs>` block is still empty in the initial HTML.
