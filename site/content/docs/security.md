---
title: Security
seoTitle: Security of SVG files in React SVG
description: Only use SVG files you trust, and know how ids and class names behave on one page.
order: 11
---

## Use files you trust

`link` and `inline` fetch a file and put its markup in your page. That is what lets your CSS style it. It also means that a file with an event handler attribute, such as `onerror`, can run code on your site.

Point `rootFolder` and `path` only at files you control: files in your repository or on your own CDN. Never at files your users upload.

`external` shows the file as an image. Browsers do not run scripts in an SVG shown that way.

## Files on another domain

`link` and `inline` load files with `fetch`, so another domain has to allow it with CORS headers. A [direct reference](/docs/direct-references) cannot use another domain at all.

## Ids

Two files may both use `id="a"` for a gradient or a mask. On one page they would collide, so the library renames an id that a file both declares and uses to one scoped to that file, such as `_1x2y3z-a`. Links inside the file are renamed with it.

An id that a file declares and never uses keeps its name, so your CSS can still select it with `inline`.

Two configs with an SVG of the same name need their own [namespace](/docs/api#namespace).

## Class names

Class names in a `<style>` element are not scoped. `.a` in one file and `.a` in another are the same class, and the styles of one can change the other. Name classes per file, or use attributes such as `fill` instead of a `<style>` element.
