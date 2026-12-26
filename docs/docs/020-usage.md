# Usage

```bash
npm install htmlnano
```

To minify inline CSS, JavaScript and SVG, install the packages you need alongside htmlnano.

```bash
npm install --save-dev cssnano postcss terser svgo
```

These packages are optional. If one is missing, htmlnano warns you and skips that optimization. If npm reports a version conflict, check the [v4 dependency requirements](/migration/v3-to-v4#optional-dependencies).

## JavaScript API

Pass an HTML string to `minify()` and await the minified string.

```js
import { minify } from 'htmlnano';

const html = '<div class="note">Hello   world!</div>';
const output = await minify(html);
// '<div class=note>Hello world!</div>'
```

Pass options as the second argument. This example keeps HTML comments and leaves JavaScript alone.

```js
const output = await minify(html, {
    removeComments: false,
    minifyJs: false
});
```

See [Presets](./presets) for the defaults and [Modules](./modules) for individual options.

### CommonJS

```js
const { minify } = require('htmlnano');

minify('<div class="note">Hello   world!</div>')
    .then(console.log)
    .catch(console.error);
```

## CLI

Minify a file or pipe HTML through standard input.

```bash
npx htmlnano index.html -o index.min.html
cat index.html | npx htmlnano > index.min.html
```

For multiple files, use `--output-dir` to keep the directory structure under a new folder. Quote the glob so htmlnano expands it.

```bash
npx htmlnano "pages/**/*.html" --output-dir dist
```

To overwrite the original files, use `--in-place`.

```bash
npx htmlnano "dist/**/*.html" --in-place
```

The CLI looks for a [config file](./config) automatically. Use `-c` to choose one or `--no-config-search` when working in an untrusted directory. Run `npx htmlnano --help` for all options.

## Webpack

```bash
npm install --save-dev html-minimizer-webpack-plugin
```

In `webpack.config.js`, add htmlnano alongside webpack 5's default minimizers.

```js
const HtmlMinimizerWebpackPlugin = require('html-minimizer-webpack-plugin');
const { htmlMinimizerWebpackPluginMinify } = require('htmlnano');

module.exports = {
    optimization: {
        minimize: true,
        minimizer: [
            '...',
            new HtmlMinimizerWebpackPlugin({
                minify: htmlMinimizerWebpackPluginMinify,
                minimizerOptions: { removeComments: false }
            })
        ]
    }
};
```
