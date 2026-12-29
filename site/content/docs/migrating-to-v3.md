---
title: Migrating to v3
seoTitle: Migrate React SVG from v2 to v3
description: What changed in version 3 and how to update your code.
order: 12
---

In v2, `setupReactSvg` made new components around your config. In v3 it returns the package's own components with your types. For most apps the update is two lines.

## 1. Pass the config to the provider

```diff
- export const { SvgProvider, Svg } = setupReactSvg({ svgMap })
+ export const { SvgProvider, Svg, config } = setupReactSvg({ svgMap })

- <SvgProvider>{children}</SvgProvider>
+ <SvgProvider config={config}>{children}</SvgProvider>
```

The provider no longer takes `svgMap`, `rootFolder`, `namespace` or `svgRenderers` as props. Make a config with `createSvgConfig` and pass that.

## 2. Remove "use client" from your config

If you added it only so that `setupReactSvg` could be called, remove it. Server components can then import from the module.

## 3. Move custom renderers to a client module

A renderer is a component, so it has to be client code. Give it its own `"use client"` module and import it into the config. See [custom renderers](/docs/api#custom-renderers).

## 4. Rename idPrefix to namespace

```diff
  setupReactSvg({
    svgMap,
-   idPrefix: "shop",
+   namespace: "shop",
  })
```

> [!WARNING]
> In JavaScript nothing tells you if you miss this. The old option is ignored, the namespace falls back to `_RI` and every definition id changes. Stylesheets, tests and snapshots that use those ids break. Search for `idPrefix` before you update.

## 5. Update types

| v2 | v3 |
| --- | --- |
| `SvgConfig`, one entry | `SvgEntry` |
| `SetupReactSvgArgs` | `SvgOptions` |
| `svgData` prop on renderers | `entry` |
| `folder` prop on renderers | `url`, already complete |

> [!WARNING]
> `SvgConfig` still exists, with a new meaning: the whole config. Check every place you use it.

`SvgProviderProps` takes one type parameter instead of two. `SvgElementArgs`, `SvgGroup` and `SvgGroupProps` are no longer exported.

## 6. Remove swr

The library no longer uses `swr`. Uninstall it if nothing else in your app needs it.
