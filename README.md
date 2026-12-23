<h1><img src="docs/static/logo.png" alt="htmlnano logo" width="90" align="absmiddle">&nbsp;htmlnano</h1>

[![npm version](https://badge.fury.io/js/htmlnano.svg)](http://badge.fury.io/js/htmlnano)
![CI](https://github.com/maltsev/htmlnano/actions/workflows/ci.yml/badge.svg)

Modular HTML minifier, built on top of the [PostHTML](https://github.com/posthtml/posthtml). Inspired by [cssnano](https://github.com/cssnano/cssnano).

## Documentation

<https://htmlnano.netlify.app>

## Usage

```bash
npm install htmlnano
```

```js
const htmlnano = require('htmlnano');
const options = {
    removeEmptyAttributes: false, // Disable the module "removeEmptyAttributes"
    collapseWhitespace: 'conservative' // Pass options to the module "collapseWhitespace"
};
// Parser and renderer options
const postHtmlOptions = {
    lowerCaseTags: true, // https://github.com/posthtml/posthtml-parser#options
    quoteAllAttributes: false // Omit quotes where HTML allows it
};

htmlnano
    // "preset" arg might be skipped (see "Presets" section below for more info)
    // "postHtmlOptions" arg might be skipped
    .process(html, options, preset, postHtmlOptions)
    .then(function (result) {
        // result.html is minified
    })
    .catch(function (err) {
        console.error(err);
    });
```

You can also serialize a parsed tree directly with `htmlnano.render(tree, options)`.
The renderer accepts `quoteAllAttributes`, `quoteStyle` (0 for automatic, 1 for single, 2 for double), `replaceQuote`, `singleTags` and `closingSingleTag`.
It preserves raw text and character references, so use it with parsed markup you trust.

Also, you can use it as CLI tool:

```bash
node_modules/.bin/htmlnano --help

# STDIN -> STDOUT
cat test.html | node_modules/.bin/htmlnano > test.min.html

# Single file
node_modules/.bin/htmlnano test.html -o test.min.html

# Multiple files / globs (quote globs so htmlnano expands them itself)
node_modules/.bin/htmlnano "dist/**/*.html" --output-dir minified
node_modules/.bin/htmlnano "dist/**/*.html" --in-place
```

More usage examples (PostHTML, CLI, Webpack): <https://htmlnano.netlify.app/usage>

## Benchmarks

Updated: 2026-12-12

[html-minifier-terser]: https://www.npmjs.com/package/html-minifier-terser/v/7.2.0
[html-minifier-next]: https://www.npmjs.com/package/html-minifier-next/v/9.1.4
[htmlnano]: https://www.npmjs.com/package/htmlnano/v/3.7.0
[minify]: https://www.npmjs.com/package/@tdewolff/minify/v/2.24.8
[minify-html]: https://www.npmjs.com/package/@minify-html/node/v/0.18.1
[swc-html]: https://www.npmjs.com/package/@swc/html/v/1.16.30

| Website                                                         | Source (KB) | [html-minifier-terser] | [html-minifier-next] |           [htmlnano] |  [minify] | [minify-html] | [swc-html] |
| --------------------------------------------------------------- | ----------: | ---------------------: | -------------------: | -------------------: | --------: | ------------: | ---------: |
| [developer.mozilla.org](https://developer.mozilla.org/en-US/)   |         120 |                  44.5% |                43.1% | **<ins>48.1%</ins>** |     41.4% |         41.3% |      41.4% |
| [css-tricks.com](https://css-tricks.com/)                       |         171 |   **<ins>34.7%</ins>** |                21.6% |                28.4% |     12.5% |         11.9% |      13.5% |
| [alistapart.com](https://alistapart.com/)                       |          67 |                  13.7% |                26.2% | **<ins>38.7%</ins>** |      9.9% |         11.1% |      10.5% |
| [en.wikipedia.org](https://en.wikipedia.org/wiki/Main_Page)     |         254 |                  11.4% |                12.6% | **<ins>12.8%</ins>** |      5.9% |          6.2% |       6.1% |
| [w3.org](https://w3.org/)                                       |          47 |   **<ins>29.1%</ins>** | **<ins>29.1%</ins>** |                28.7% |     24.2% |         24.1% |      24.0% |
| [mastodon.social](https://mastodon.social/explore)              |          36 |                   6.1% |  **<ins>9.8%</ins>** |                 9.7% |      5.5% |          8.3% |       9.1% |
| [stackoverflow.blog](https://stackoverflow.blog/)               |         135 |   **<ins>28.9%</ins>** |                 7.8% |                 7.6% |      4.5% |          5.0% |       5.5% |
| [edri.org](https://edri.org/)                                   |          87 |                  24.3% | **<ins>35.3%</ins>** |                34.4% |     11.1% |         10.5% |      11.6% |
| [github.com](https://github.com/)                               |         527 |   **<ins>31.5%</ins>** |                17.7% |                17.6% |      4.7% |          4.3% |       4.4% |
| [lafrenchtech.gouv.fr](https://lafrenchtech.gouv.fr/)           |         187 |                  32.5% | **<ins>69.8%</ins>** | **<ins>69.8%</ins>** |     29.8% |         30.4% |      30.6% |
| [eff.org](https://eff.org/)                                     |          52 |                  18.4% | **<ins>19.8%</ins>** |                18.6% |     13.8% |         12.7% |      13.3% |
| [apple.com](https://apple.com/)                                 |         247 |   **<ins>19.8%</ins>** |                11.9% |                10.9% |      7.6% |          6.8% |       6.6% |
| [leanpub.com](https://leanpub.com/)                             |         593 |   **<ins>15.6%</ins>** |                 8.5% |                 8.8% |      4.9% |          5.0% |       5.1% |
| [html.spec.whatwg.org](https://html.spec.whatwg.org/multipage/) |         152 |    **<ins>1.6%</ins>** |                 0.4% |                 0.4% |      0.3% |          0.2% |       0.3% |
| [un.org](https://un.org/en/)                                    |         163 |                  23.4% | **<ins>45.0%</ins>** |                44.5% |     18.9% |         16.6% |      16.5% |
| [home.cern](https://home.cern/)                                 |         355 |                  11.5% |                21.2% | **<ins>22.8%</ins>** |      6.8% |          8.1% |       8.3% |
| [weather.com](https://weather.com/)                             |         393 |   **<ins>17.1%</ins>** |                11.3% |                10.6% |      8.8% |          8.5% |       8.6% |
| [bbc.co.uk](https://bbc.co.uk/)                                 |         747 |                   7.8% |  **<ins>8.2%</ins>** |  **<ins>8.2%</ins>** |      4.9% |          6.5% |       6.6% |
| [faz.net](https://faz.net/aktuell/)                             |        1590 |                   7.1% |                11.8% | **<ins>16.3%</ins>** |       N/A |          4.2% |       8.5% |
| [tc39.es](https://tc39.es/ecma262/)                             |        7643 |    **<ins>9.1%</ins>** |                 7.9% |                 7.2% |      6.4% |          6.0% |       6.1% |
| **Avg. minify rate**                                            |             |              **20.1%** |            **21.4%** |            **22.5%** | **11.7%** |     **11.8%** |  **12.0%** |

Latest benchmarks: <https://github.com/maltsev/html-minifiers-benchmark> (updated daily).
