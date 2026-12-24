# Usage

```bash
npm install htmlnano
```

## JavaScript API

Upgrading an existing project? See [Migrating from v3 to v4](./migration).

Both ESM and CommonJS expose named functions. In v4, replace the plugin
factory and `process` calls with `minify(input, options)`. It resolves to an
HTML string. The former fourth argument is now `options.processOptions`.

### ESM

```js
import { minify, presets } from 'htmlnano';

const output = await minify(input, {
    preset: presets.max,
    collapseWhitespace: 'aggressive',
    minifyJs: false
});
```

Omit `preset` to use the configured preset or the default `presets.safe`.
Use `preset: {}` to start with all modules disabled. See [Config](./config)
for precedence and how to disable file discovery.

### Working with a tree

```js
import { minifyTree, parse, render } from 'htmlnano';

const processOptions = {
    lowerCaseTags: true,
    quoteAllAttributes: false,
    quoteStyle: 1
};
const tree = parse(input, processOptions);
await minifyTree(tree, { processOptions, collapseWhitespace: 'conservative' });
const output = render(tree, processOptions);
```

`parse` replaces `parser`. It returns a plain array of nodes. `minifyTree`
mutates and returns that same array, including when a custom module supplies a
replacement tree. To keep the original, pass `structuredClone(tree)`. Use
separate trees for concurrent runs.

Pass matching settings to all three calls so nested HTML and the final output
use the same XML mode, quote preferences and void element settings. `render`
doesn't read presets or config files. For example, to match the default
preset's `removeAttributeQuotes: true`, pass `quoteAllAttributes: false`
to `render`. An explicit `quoteAllAttributes: true` keeps quotes unless
`removeAttributeQuotes.force` is enabled. If custom modules change render
settings during processing, use `minify` to apply those changes automatically.

### Parser options

Use `parse(html, options)` to get the same array of nodes that
`minify()` passes to the minifier. By default, `lowerCaseTags` and
`lowerCaseAttributeNames` are disabled. The parser always preserves character
references, including `&quot;` in attributes. The legacy `decodeEntities` option
is deprecated and ignored.

For both strings and supplied trees, htmlnano keeps the source spelling of
HTML names by default and ignores ASCII case when matching them. Only the
first occurrence of an HTML attribute survives, including when it has no value.
Enable `lowerCaseTags` or `lowerCaseAttributeNames` to change the spelling
of HTML names. XML mode and SVG and MathML elements preserve case-sensitive
names such as `viewBox`. HTML children of integration points such as SVG
`foreignObject` follow the HTML rules again.

The parser, custom modules and renderer share the same nodes. Pass one node or
a flat array of nodes to `render`. Each element has a string `tag`, an `attrs`
object and a `children` array, even when empty. Non-HTML elements also carry
a `namespace` of `svg`, `math` or `xml`. This survives cloning, and `minifyTree`
recomputes it from the element’s position and parser options. Bare attributes such as
`disabled` have the value `true`, while `disabled=""` has the value `''`.
Use `delete node.attrs.disabled` to remove an attribute.

### Entity encoding in trees and custom modules

Supply strings in their HTML source form, including when returning a replacement
tree from a custom module. Attribute strings omit the surrounding quotes. The
renderer escapes the delimiter it chooses, even with `replaceQuote: false`.

Use `htmlnano.decodeAttribute(value)` once to read a string as the browser would.
For example, `&amp;quot;` becomes the six characters `&quot;`. Use
`htmlnano.encodeAttribute(value)` once to store a changed semantic value.
It protects ampersands and carriage returns. Leave untouched source strings
alone so their original spelling survives.

```js
const title = node.attrs.title;
if (typeof title === 'string') {
    node.attrs.title = htmlnano.encodeAttribute(htmlnano.decodeAttribute(title) + ' & more');
}
```

Ordinary text and RCDATA (such as `textarea` and `title`) retain references.
Use `&lt;b&gt;` for the text `<b>` and `&amp;` for a literal ampersand.
In raw text such as `script` and `style`, references are literal characters.
Keep the original script or stylesheet syntax there.

Comment values contain only the body. The renderer adds the delimiters.
Doctype and CDATA values include the entire declaration or section.
Use `{ type: 'text', value: '...' }` for text and `{ type: 'raw', value: '...' }`
for already serialized markup such as optimized SVG. The renderer writes both
verbatim, and text transforms skip raw nodes.

### Additional parser options

You can also pass `xmlMode`, `recognizeSelfClosing` and `recognizeCDATA`, or
use these htmlnano options:

- `sourceLocations: true` adds `location.start` and `location.end` to elements.
  Both positions use one-based line and column numbers and include the endpoints.
- `directives` accepts an array of rules such as
  `{ name: '?php', start: '<', end: '>' }`. Names may be strings or regular
  expressions. Doctypes are always preserved.

### CommonJS

```js
const { minify } = require('htmlnano');

minify(input, { removeEmptyAttributes: false })
    .then(output => console.log(output))
    .catch(console.error);
```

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
