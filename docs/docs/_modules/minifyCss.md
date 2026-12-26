### minifyCss

Minifies CSS in `<style>` tags and `style` attributes with [cssnano](https://cssnano.co/).

```bash
npm install --save-dev cssnano postcss
```

htmlnano skips non-CSS styles, AMP boilerplate and elements with an `integrity` attribute. If a style contains invalid CSS, htmlnano keeps it and continues with the other styles.

#### Options

htmlnano uses cssnano's default preset. To customize [individual optimizations](https://cssnano.co/docs/optimisations/), use `disable` and `options`. This example keeps color values as written and removes all CSS comments.

```js
await htmlnano.minify(html, {
    minifyCss: {
        disable: ['colormin'],
        options: {
            discardComments: { removeAll: true }
        }
    }
});
```

The experimental `recoverSyntaxErrors: true` option can discard malformed declarations in `<style>` tags. It's off by default, even in `max`.

Use caution with cssnano's advanced preset. It can remove fonts or rename animations used by other stylesheets or JavaScript.

#### Example with the default settings

Source:

```html
<style>h1 { margin: 10px 10px 10px 10px; color: #ff0000; }</style>
```

Minified:

```html
<style>h1{margin:10px;color:red}</style>
```
