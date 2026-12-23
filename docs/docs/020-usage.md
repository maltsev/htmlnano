# Usage

```bash
npm install htmlnano
```

## JavaScript API

### ESM

```js
import htmlnano, { presets } from 'htmlnano';

const options = {
    removeEmptyAttributes: false,
    collapseWhitespace: 'conservative'
};

// Parser and renderer options
const processOptions = {
    lowerCaseTags: true,
    quoteAllAttributes: false
};

// "preset" arg might be skipped (see "Presets" section below for more info)
// "processOptions" arg might be skipped
const result = await htmlnano.process(html, options, presets.safe, processOptions);
// result.html is minified
```

The fourth argument accepts parser and renderer options. You can also pass a parsed array to `htmlnano.process`
to skip parsing. The result exposes the mutable `tree`, its `messages`, and an
`html` getter that renders the current tree on demand.

### Parser options

Use `htmlnano.parser(html, options)` to get the same array of nodes that
`htmlnano.process()` passes to the minifier. By default, `lowerCaseTags`,
`lowerCaseAttributeNames` and `decodeEntities` are disabled. The parser
preserves entity spelling except for `&quot;` in attribute values,
which the renderer can quote again.

You can also pass `xmlMode`, `recognizeSelfClosing` and `recognizeCDATA`, or
use these htmlnano options:

- `recognizeNoValueAttribute: true` represents bare attributes such as
  `disabled` as `true` and keeps `disabled=""` as an empty string.
- `sourceLocations: true` adds `location.start` and `location.end` to elements.
  Both positions use one-based line and column numbers and include the endpoints.
- `directives` accepts an array of rules such as
  `{ name: '?php', start: '<', end: '>' }`. Names may be strings or regular
  expressions. Doctypes are always preserved.

### CommonJS

```js
const htmlnano = require('htmlnano');

const options = {
    removeEmptyAttributes: false,
    collapseWhitespace: 'conservative'
};

htmlnano
    .process(html, options)
    .then((result) => {
        // result.html is minified
    })
    .catch((err) => {
        console.error(err);
    });
```

## PostHTML

Install `posthtml` separately and add `htmlnano` as the final plugin:

```js
const posthtml = require('posthtml');
const htmlnano = require('htmlnano');
const options = {
    removeComments: false,
    collapseWhitespace: 'conservative'
};
const posthtmlPlugins = [
    /* other PostHTML plugins */

    htmlnano(options)
];

const posthtmlOptions = {
    parser: htmlnano.parser,
    // See PostHTML docs
};

posthtml(posthtmlPlugins)
    .process(html, posthtmlOptions)
    .then((result) => {
        // result.html is minified
    })
    .catch((err) => {
        console.error(err);
    });
```

Use `htmlnano.parser` when configuring PostHTML. PostHTML's default parser can
interpret literal `<textarea>` content as elements and change its value before
plugins run. `htmlnano.process()` and the CLI already use this parser. A custom
`parser` passed to `htmlnano.process()` takes precedence over the default.

## CLI

You can use `htmlnano` as a CLI tool:

```bash
npx htmlnano --help
```

The options can be passed via the configuration file:

```bash
echo '{"collapseWhitespace": "all", "removeComments": "all"}' > config.json
npx htmlnano test.html -c config.json
```

### Input and output

With no input (or `-`) `htmlnano` reads from STDIN and writes to STDOUT:

```bash
cat test.html | npx htmlnano > test.min.html
```

A single input with `-o`/`--output` writes to a file:

```bash
npx htmlnano test.html -o test.min.html
```

You can pass multiple inputs and/or glob patterns. Quote glob patterns so they
are expanded by `htmlnano` itself (this makes them behave the same on shells
that don't expand globs, such as on Windows):

```bash
npx htmlnano "dist/**/*.html" extra.html --output-dir minified
```

With `--output-dir <dir>` every input is written under `<dir>`, preserving its
path relative to the deepest common parent directory of all inputs. For
example, given `pages/a.html` and `pages/nested/b.html`, the output is written
to `<dir>/a.html` and `<dir>/nested/b.html`.

Use `--in-place` to rewrite each input file in place (mutually exclusive with
`-o`/`--output` and `--output-dir`):

```bash
npx htmlnano "dist/**/*.html" --in-place
```

Per-file progress is reported on STDERR. When more than one input is given,
`--output-dir` or `--in-place` is required.

### Config discovery

Without `-c`/`--config`, `htmlnano` looks for a config file in the working
directory and its parents. Use `--no-config-search` to turn that lookup off:

```bash
npx htmlnano test.html --no-config-search
```

Executable config files are `require()`d, so their top-level code runs — pass
`--no-config-search` whenever the working directory may sit inside an untrusted
tree. See [Config](./config) for details. An explicit `-c`/`--config
<file>` is still loaded even with `--no-config-search`, since only the implicit
lookup is disabled.

## Webpack

```sh
npm install html-minimizer-webpack-plugin --save-dev
```

```js
// webpack.config.js
const HtmlMinimizerWebpackPlugin = require('html-minimizer-webpack-plugin');
const htmlnano = require('htmlnano');

module.exports = {
    optimization: {
        minimize: true,
        minimizer: [
                // For webpack@5 you can use the `...` syntax to extend existing minimizers (i.e. `terser-webpack-plugin`).
                // `...`,
                new HtmlMinimizerWebpackPlugin({
                    // Add HtmlMinimizerWebpackPlugin options here.
                    // test: /\.html(\?.*)?$/i,

                    // Use htmlnano as HtmlMinimizerWebpackPlugin's minimizer.
                    minify: htmlnano.htmlMinimizerWebpackPluginMinify,
                    minimizerOptions: {
                        // Add htmlnano options here.
                        removeComments: false,
                        collapseWhitespace: 'conservative'
                    }
                })
            ]
    }
}
```

## Gulp

```bash
npm i -D gulp-posthtml
```

```js
const gulp = require('gulp');
const posthtml = require('gulp-posthtml');
const htmlnano = require('htmlnano');
const options = {
  removeComments: false
};

gulp.task('default', function () {
    return gulp
        .src('./index.html')
        .pipe(posthtml([
            // Add `htmlnano` as a final plugin
            htmlnano(options)
        ], { parser: htmlnano.parser }))
        .pipe(gulp.dest('./build'));
});
```
