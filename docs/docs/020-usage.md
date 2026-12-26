# Usage

Upgrading from v3? See the [v3 → v4 migration guide](/migration/v3-to-v4).

## Installation

```bash
npm install htmlnano
```

The default [preset](./presets) includes minification of inline CSS, JavaScript and SVG.
These modules rely on optional peer dependencies. Install the ones you use.

| Module | Install |
| --- | --- |
| [minifyCss](./modules#minifycss) | `npm install --save-dev cssnano postcss` |
| [minifyJs](./modules#minifyjs) | `npm install --save-dev terser` |
| [minifySvg](./modules#minifysvg) | `npm install --save-dev svgo` |

If a package is missing, htmlnano [warns and skips the affected optimization](./config#optional-dependency-warnings).
If you run htmlnano in production, install the packages you need as regular dependencies.

## JavaScript API

`minify(html, options?)` returns a promise that resolves to the minified HTML string.
Call `await minify(html)` to use your project's [configuration](./config) or the default `safe` preset.

### ES modules

You can select a preset and override individual modules in the same call.
For example, if your build already optimizes scripts, you can disable JavaScript minification
while keeping the other optimizations from `safe`.

```js
import { minify, presets } from 'htmlnano';

const output = await minify(html, {
    preset: presets.safe,
    collapseWhitespace: 'aggressive',
    minifyJs: false
});
```

### CommonJS

The same named exports are available through `require()`.

```js
const { minify } = require('htmlnano');

minify(html, { removeEmptyAttributes: false })
    .then(output => console.log(output))
    .catch(console.error);
```

### HTML output

By default, htmlnano preserves the spelling of tag and attribute names.
To normalize HTML names to lowercase, pass `processOptions` alongside your module settings.

```js
const output = await minify(html, {
    processOptions: { lowerCaseTags: true, lowerCaseAttributeNames: true },
    removeAttributeQuotes: false
});
```

Case-sensitive SVG and MathML names such as `viewBox` are preserved.
See [removeAttributeQuotes](./modules#removeattributequotes) for control over quote style.

## CLI

### Input and output

Minify a single file with `-o` or redirect standard output. With no input file or with `-`, htmlnano reads from standard input.

```bash
npx htmlnano index.html -o index.min.html
cat index.html | npx htmlnano > index.min.html
```

For multiple files, use `--output-dir` or `--in-place`. Quote glob patterns so htmlnano expands them consistently across shells.

```bash
npx htmlnano "pages/**/*.html" --output-dir dist
```

htmlnano preserves paths relative to the deepest common directory of all inputs.
For example, `pages/index.html` and `pages/blog/post.html` become `dist/index.html` and `dist/blog/post.html`.

Use `--in-place` to overwrite the input files. This is useful as a final step in a static site build.

```bash
npx htmlnano "dist/**/*.html" --in-place
```

### Configuration

The CLI uses the same [config files](./config) as the JavaScript API.
Use `-p` to select a preset or `-c` to load a specific file.

```bash
npx htmlnano index.html -p ampSafe -o index.min.html
npx htmlnano index.html -c config.json -o index.min.html
```

In an untrusted working directory, use `--no-config-search` to disable automatic config discovery.
Run `npx htmlnano --help` for the full list of options.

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
