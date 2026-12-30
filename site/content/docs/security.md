---
title: Security
seoTitle: Security of SVG files in React SVG
description: Only use SVG files you trust, and know how ids and styles behave on one page.
order: 11
---

## Use files you trust

`link` and `inline` fetch a file and put its markup in your page. That is what lets your CSS style it. It also means that a file with an event handler attribute, such as `onerror`, can run code on your site.

Point `rootFolder` and `path` only at files you control: files in your repository or on your own CDN. Never at files your users upload.

`external` shows the file as an image. Browsers do not run scripts in an SVG shown that way.

## Files on another domain

`link` and `inline` load files with `fetch`, so another domain has to allow it with CORS headers. A [direct reference](/docs/direct-references) cannot use another domain at all.

## Ids

Two files may both use `id="a"` for a gradient or a mask. On one page they would collide, so the library renames an id that the same file uses in `url(#a)`, `href="#a"`, an `aria-*` attribute such as `aria-labelledby`, or an animation's `begin` or `end` to one scoped to that file, such as `_1x2y3z-a`. Those uses are renamed with it.

Any other id keeps its name, so your CSS can still select it with `inline`. That includes an id used only by a `<style>` selector. Make those unique yourself.

Two configs with an SVG of the same name need their own [namespace](/docs/api#namespace).

## Styles in a file

With `link` and `inline`, a `<style>` element in a file applies to your whole page. A rule for `path` changes every SVG on it, and two files that both use `.a` change each other. Use attributes such as `fill` instead, or class names that are unique to the file.
