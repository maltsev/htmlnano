# Presets

A preset is an object containing module settings. The safe preset omits disabled
modules. Derived presets can explicitly set a module to `false` to disable an
inherited setting, as `ampSafe` does for `minifyJs`.

Currently the following presets are available:

- [safe](https://github.com/maltsev/htmlnano/blob/master/src/presets/safe.ts) — default preset for safe minification.
- [ampSafe](https://github.com/maltsev/htmlnano/blob/master/src/presets/ampSafe.ts) — same as `safe` but tailored for [AMP pages](https://www.ampproject.org/).
- [max](https://github.com/maltsev/htmlnano/blob/master/src/presets/max.ts) — maximal minification (might break some pages).

## `safe` compatibility contract

`safe` preserves browser-parsed HTML behavior, not the original source. It may
simplify syntax and remove empty or redundant whitespace when the result parses
as an equivalent HTML document or fragment.

It does not guarantee preservation of `outerHTML`, attribute presence or order,
comments removed by `removeComments: 'safe'`, or XHTML/XML serialization.
`ampSafe` follows the same contract while keeping the output valid AMP HTML.

For optional tags, `safe` uses
`removeOptionalTags: { removeStartTags: false }`: it retains every explicit
start tag while omitting eligible end tags. `ampSafe` inherits this conservative
setting. `max` uses `removeOptionalTags: true`, so it may omit eligible start
tags as well as end tags.

The completed preset changes differ as follows:

| Behavior | `safe` | `ampSafe` | `max` |
| --- | --- | --- | --- |
| Attribute quotes | Removes optional quotes | Same as `safe` | Removes optional quotes |
| Optional tags | End tags only | End tags only | Start and end tags |
| Doctype normalization | Short HTML5 doctypes only | Short HTML5 doctypes only | Broad, including legacy doctypes |
| IE conditional comments | Unchanged | Unchanged | Minifies their contents |
| Attribute sorting | Disabled | Disabled | Alphabetical |
| JSON attributes | Explicit opt-in | Same as `safe` | Detects objects/arrays in all `data-*` attributes |

`ampSafe` otherwise differs from `safe` by enabling AMP-specific boolean
attribute collapsing and disabling JavaScript minification. Attribute sorting
remains out of both safe presets because measurements on the cached benchmark
corpus showed that it increased gzip and Brotli sizes despite leaving raw size
unchanged.

`max` enables lossy modules on purpose. The most visible one is
[`removeEmptyElements`](./modules#removeemptyelements) with
`removeWithAttributes: 'presentational'`: empty elements whose attributes are all
presentational (`class`, `style`, `aria-hidden`) are dropped, which removes
purely decorative markup such as carousel dots, skeleton loaders and spacers.
Elements with an `id`, a `role`, `data-*`, event handlers and the like are kept,
as are `<canvas>`, `<slot>`, `<iframe>`, custom elements and interactive elements
such as `<button>` and `<a>`. Removal keeps the meaning and accessibility of the
page intact, but `class` is also a scripting hook, so a decorative element that
some script looks up by class will no longer be found. If you want those
decorations back, override the module:

```js
htmlnano.minify(html, { preset: htmlnano.presets.max, removeEmptyElements: true });
```

`max` also configures [`minifyJs`](./modules#minifyjs) with `format: { comments: false }`, which drops the
`@license`/`@preserve`/`/*!` comments Terser keeps by default. That is a legal trade-off — most JS licenses
require the notice to be distributed with the code — so only use it when the notices are shipped elsewhere.
To keep them:

```js
htmlnano.minify(html, { preset: htmlnano.presets.max, minifyJs: { format: { comments: 'some' } } });
```

## Selecting a preset

Use the `preset` option to choose a built-in preset. You can also import
a preset directly from its package entry point.

```js
import { minify } from 'htmlnano';
import ampSafe from 'htmlnano/presets/ampSafe';

const output = await minify(html, { preset: ampSafe, collapseWhitespace: 'conservative' });
```

To enable only the modules you specify, disable config discovery and pass
an empty preset.

```js
const output = await minify(html, { preset: {}, skipConfigLoading: true, removeComments: true });
```

## Custom presets

Start with any module settings or extend a built-in preset. Direct options
override the selected preset.

```js
import { minify, presets } from 'htmlnano';

const emailPreset = { ...presets.safe, mergeStyles: true };
const output = await minify(html, { preset: emailPreset, removeComments: false });
```
