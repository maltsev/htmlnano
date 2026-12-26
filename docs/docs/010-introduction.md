---
sidebar_position: 1
slug: /
---

# Introduction

htmlnano minifies HTML. By default, it collapses whitespace, removes most comments and drops optional attribute quotes and end tags.

For example, this HTML

```html
<div class="note">Hello   world!</div>
```

becomes

```html
<div class=note>Hello world!</div>
```

[Get started](./usage) with JavaScript, the CLI or webpack.
The default [preset](./presets) works for most sites. You can [configure](./config) individual [modules](./modules) to keep comments, minify inline CSS or change how htmlnano handles whitespace.

Upgrading from v3? See the [v3 → v4 migration guide](/migration/v3-to-v4).
