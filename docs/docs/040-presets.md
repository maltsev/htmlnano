# Presets

A preset groups [module settings](./modules) for a particular use case.
You can override any of its settings in a [config file](./config) or when calling `minify()`.

## Choosing a preset

- **`safe`** (default) uses conservative optimizations intended to preserve how browsers interpret your HTML.
- **`ampSafe`** adapts `safe` for [AMP pages](https://amp.dev/). It collapses AMP boolean attributes and disables JavaScript minification.
- **`max`** favors smaller output. It enables more aggressive optimizations, including merging scripts and styles and removing unused CSS.

| Optimization | `safe` | `ampSafe` | `max` |
| --- | --- | --- | --- |
| [Whitespace](./modules#collapsewhitespace) | Conservative | Conservative | All |
| [Optional tags](./modules#removeoptionaltags) | End tags | End tags | Start and end tags |
| [Doctype normalization](./modules#normalizedoctype) | HTML5 only | HTML5 only | Includes legacy doctypes |
| [HTML comments](./modules#removecomments) | Keep special comments | Keep special comments | Remove all |
| [JavaScript](./modules#minifyjs) | Keep license comments | Disabled | Remove license comments |
| [JSON](./modules#minifyjson) | Scripts | Scripts | Scripts and detected JSON in `data-*` attributes |
| [Unused CSS removal](./modules#removeunusedcss) | Disabled | Disabled | PurgeCSS |

Even with `safe`, the source markup can change. For example, an empty `class` attribute
may disappear and optional attribute quotes may be omitted. If your application relies
on the presence of an attribute or compares serialized HTML, review those module settings.

No preset sanitizes HTML. If you accept untrusted markup, use a dedicated HTML
sanitizer on the final output before serving it. For untrusted inputs, consider
disabling `minifyJs` to avoid expensive JavaScript compression.

## Selecting a preset

Use the preset name in a config file (`"preset": "ampSafe"`) or on the command line
(`--preset ampSafe`). In JavaScript, pass the preset object.

```js
import { minify, presets } from 'htmlnano';

const output = await minify(html, { preset: presets.ampSafe });
```

## Customizing a preset

Before deploying with `max`, check any markup or styles that JavaScript uses at runtime.
For example, `max` can remove an empty `<span class="dot"></span>` used by a carousel.
PurgeCSS can also discard styles for classes that the carousel adds after the page loads.

The following configuration keeps empty elements with attributes, protects a dynamically
added class and preserves JavaScript license comments.

```js
const output = await minify(html, {
    preset: presets.max,
    removeEmptyElements: true,
    removeUnusedCss: { tool: 'purgeCSS', safelist: ['is-active'] },
    minifyJs: { format: { comments: 'some' } }
});
```

To reuse the same settings across projects, create a preset by extending a built-in one.

```js
const emailPreset = { ...presets.safe, mergeStyles: true, minifyJs: false };
const output = await minify(html, { preset: emailPreset });
```

To run only specific modules, start with an empty preset and disable config loading.

```js
const output = await minify(html, {
    preset: {},
    skipConfigLoading: true,
    removeComments: 'safe',
    collapseWhitespace: 'conservative'
});
```
