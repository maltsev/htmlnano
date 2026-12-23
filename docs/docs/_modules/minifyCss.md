### minifyCss

Minifies CSS with [cssnano](http://cssnano.co/) inside `<style>` tags and `style` attributes.

Only `<style>` tags with a CSS type (`text/css` or no `type` attribute) are minified.
Other style types (for example `text/less`) are left untouched.
CDATA wrappers are preserved, even when surrounded by whitespace.

Skipped nodes:

- Any element with an `integrity` attribute (covers both `<style>` tags and `style` attributes).
- AMP boilerplate styles (`amp-boilerplate`, `amp4ads-boilerplate`, `amp4email-boilerplate`).

Notes:

- Identical CSS is minified once per document. Processors are initialized only for CSS that needs minification.
- By default, CSS that PostCSS cannot parse is preserved in its original style node or attribute. Other CSS is still minified. Configuration and other plugin errors continue to throw.
- With the built-in `default` preset and no custom options, distinct inline declaration lists are processed
  together as independent PostCSS roots, sharing plugin setup without merging styles. Custom options keep each style separate.
- htmlnano wraps each attribute in a temporary rule (`a{...}`) and removes the wrapper after minification.
- For inline styles, htmlnano turns off rule merging while keeping declaration merging enabled.
  It also disables `minifySelectors`, `minifyParams`, `normalizeCharset`, `uniqueSelectors`, and
  `normalizeUnicode` in the default and advanced presets, plus `reduceIdents` and `zindex` in advanced.
  Explicit plugin settings take precedence. The lite preset has none of these optimizations.
- An explicit `configFile` controls both stylesheets and attributes. cssnano disallows combining a
  configuration file with inline options, so include any necessary exclusions in the file.

Install cssnano 10 and PostCSS to use this feature.

```bash
npm install --save-dev cssnano@10 postcss@^8.5.35
```

#### Options

htmlnano uses cssnano's default preset. When migrating from cssnano 7–9, omit `preset: 'default'`
and replace preset tuples with `disable` and `options`. cssnano 10 no longer accepts custom plugin lists.
See [cssnano's optimizations](https://cssnano.co/docs/optimisations/) for individual settings.

```js
htmlnano.process(html, {
    minifyCss: {
        disable: ['colormin'],
        options: {
            discardComments: { removeAll: true }
        }
    }
});
```

##### Experimental syntax recovery

Set `minifyCss: { recoverSyntaxErrors: true }` to try dropping malformed declarations such as
`--theme font: 18px sans-serif` from a `<style>` stylesheet that PostCSS rejects.
Recovery preserves the surviving CSS verbatim and keeps the original if the repair fails
validation or saves no bytes. Recovered stylesheets are skipped by `removeUnusedCss`.
The option is off in every preset, including `max`.

##### The `advanced` preset

cssnano 10 includes the advanced preset. Import it in a JavaScript configuration to opt in.

```js
import advanced from 'cssnano/presets/advanced';

htmlnano.process(html, {
    minifyCss: { preset: advanced }
});
```

Be aware of what you are opting into. htmlnano minifies every `<style>` tag and every `style`
attribute on its own, and it never sees the page's external stylesheets or its scripts, so the
`advanced` plugins that reason about a whole document are unsound here:

- `discardUnused` drops `@font-face`, `@keyframes` and `@counter-style` rules that nothing in the same `<style>` tag references — including fonts and animations used by an external stylesheet or added at runtime. On a real page this silently changes the rendering.
- `reduceIdents` and `mergeIdents` rename those identifiers, which breaks the same cross-stylesheet
  and JavaScript references (`element.style.animationName`, `grid-template-areas`, …).
- `zindex` rebases `z-index` values, which is only safe for a self-contained stylesheet.

#### Example

Source:

```html
<div>
    <style>
        h1 {
            margin: 10px 10px 10px 10px;
            color: #ff0000;
        }
    </style>
</div>
```

Minified:

```html
<div>
    <style>h1{margin:10px;color:red}</style>
</div>
```
