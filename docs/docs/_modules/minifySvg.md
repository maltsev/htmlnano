### minifySvg

Minifies inline `<svg>` elements with [SVGO](https://github.com/svg/svgo/).

```bash
npm install --save-dev svgo
```

htmlnano keeps IDs and definitions that other parts of the page may use, such as icons in a shared sprite. It skips SVGs with embedded HTML or `<foreignObject>` and leaves invalid SVG alone.

#### Options

Pass [SVGO options](https://github.com/svg/svgo/blob/master/README.md) directly to `minifySvg`. By default, SVGO makes multiple passes. Set `multipass` to `false` to limit it to one.

```js
await htmlnano.minify(html, { minifySvg: { multipass: false } });
```

#### Inline SVG defaults

Each SVG is optimized independently. A symbol or gradient that appears unused in one SVG may be referenced by a `<use>` element elsewhere on the page.
For this reason, htmlnano disables `cleanupIds`, `removeUselessDefs` and `removeHiddenElems` in SVGO's `preset-default`.

The `safe` and `ampSafe` presets also disable `collapseGroups` and `convertShapeToPath`.
If you supply your own `plugins` list, check that any IDs, classes and shapes used by CSS or JavaScript survive optimization.

#### Example

Source:

```html
<svg width="20" height="20"><circle cx="10" cy="10" r="8" fill="#ff0000" /></svg>
```

Minified:

```html
<svg width="20" height="20"><circle cx="10" cy="10" r="8" fill="red"/></svg>
```
