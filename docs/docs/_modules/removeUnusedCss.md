### removeUnusedCss

Removes unused rules from `<style>` tags with [PurgeCSS](https://purgecss.com). Only `max` enables this module by default.

```bash
npm install --save-dev purgecss
```

#### With PurgeCSS (recommended)

PurgeCSS checks the HTML for selectors. It can't see classes added later by JavaScript. Add them to `safelist` to keep their styles.

```js
await htmlnano.minify(html, {
    removeUnusedCss: {
        tool: 'purgeCSS',
        safelist: ['is-open', 'is-loading']
    }
});
```

htmlnano supplies the HTML, CSS and extractors. It ignores the PurgeCSS options `content`, `css` and `extractors`. It skips AMP boilerplate and styles in declarative shadow roots.

#### Scope and limitations

Only inline `<style>` blocks are processed. External stylesheets are outside the scope of this module.
A stylesheet with a syntax error is preserved, and a style block with no remaining rules is removed.

With multiple style blocks or nonempty `style` attributes, a font, animation or CSS variable can be defined in one place and used in another. In that case htmlnano disables PurgeCSS's `fontFace`, `keyframes` and `variables` cleanup while still removing unused selectors.

#### With uncss

**Only use `tool: 'uncss'` with HTML you fully trust.** uncss runs scripts during your build, can read local files and can make network requests. It's unmaintained and has dependencies with known vulnerabilities. Use PurgeCSS for new projects.

For existing projects, install `uncss` and pass [uncss options](https://github.com/uncss/uncss) alongside `tool: 'uncss'`. htmlnano ignores `stylesheets`, `ignoreSheets` and `raw`.

#### Example

With `removeUnusedCss: true`, the unused `.a` rule disappears.

```html
<style>.a { color: red } .b { color: blue }</style>
<div class="b">Hi</div>
```

Minified:

```html
<style>.b{color:blue}</style><div class=b>Hi</div>
```
