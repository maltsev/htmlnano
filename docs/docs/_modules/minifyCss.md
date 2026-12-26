### minifyCss

Minifies CSS in `<style>` tags and `style` attributes with [cssnano](https://cssnano.co/).

```bash
npm install --save-dev cssnano postcss
```

htmlnano skips non-CSS styles, AMP boilerplate and elements with an `integrity` attribute.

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

If you use cssnano's `configFile`, put all your cssnano settings in that file. It applies to both stylesheets and inline attributes. cssnano doesn't allow combining a config file with inline plugin options.

#### Handling invalid CSS

A syntax error in one stylesheet or attribute doesn't prevent htmlnano from optimizing the rest of the page.
Configuration and plugin errors still fail the build.

Set `minifyCss: { recoverSyntaxErrors: true }` to try removing malformed declarations from `<style>` tags.
This experimental option is disabled in all presets. Recovered stylesheets skip [unused CSS removal](./modules#removeunusedcss).

#### Advanced preset

cssnano's advanced preset assumes it can see all uses of a rule. htmlnano optimizes each `<style>` block independently, so the preset can remove fonts or rename animations used by other stylesheets or JavaScript. Use it only for self-contained stylesheets.

```js
import advanced from 'cssnano/presets/advanced';

await htmlnano.minify(html, { minifyCss: { preset: advanced } });
```

#### Example with the default settings

Source:

```html
<style>h1 { margin: 10px 10px 10px 10px; color: #ff0000; }</style>
```

Minified:

```html
<style>h1{margin:10px;color:red}</style>
```
