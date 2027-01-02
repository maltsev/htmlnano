<h1><img src="docs/static/logo.png" alt="htmlnano logo" width="90" align="absmiddle">&nbsp;htmlnano</h1>

[![npm version](https://badge.fury.io/js/htmlnano.svg)](http://badge.fury.io/js/htmlnano)
![CI](https://github.com/maltsev/htmlnano/actions/workflows/ci.yml/badge.svg)

Modular HTML minifier. Inspired by [cssnano](https://github.com/cssnano/cssnano).

## Documentation

<https://htmlnano.netlify.app>

## Usage

```bash
npm install htmlnano
```

```js
import { minify, presets } from 'htmlnano';

const output = await minify(input, {
    preset: presets.max,
    collapseWhitespace: 'aggressive',
    minifyJs: false
});
```

For the default safe preset, call `await minify(input)`. To work with a plain
tree, use `parse(input)`, then `await minifyTree(tree, options)` and
`render(tree, renderOptions)`. See [Usage](docs/docs/020-usage.md) for matching render settings.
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

More usage examples (CLI, Webpack): <https://htmlnano.netlify.app/usage>

## Benchmarks

Updated: 2027-01-02

[html-minifier-next]: https://www.npmjs.com/package/html-minifier-next/v/9.1.4
[htmlnano]: https://www.npmjs.com/package/htmlnano/v/4.0.0
[minify]: https://www.npmjs.com/package/@tdewolff/minify/v/2.24.8
[minify-html]: https://www.npmjs.com/package/@minify-html/node/v/0.18.1
[swc-html]: https://www.npmjs.com/package/@swc/html/v/1.16.32

| Website                                                         | Source (KB) | [html-minifier-next] |           [htmlnano] |  [minify] | [minify-html] | [swc-html] |
| --------------------------------------------------------------- | ----------: | -------------------: | -------------------: | --------: | ------------: | ---------: |
| [alistapart.com](https://alistapart.com/)                       |          67 |                26.2% | **<ins>38.7%</ins>** |      9.9% |         11.1% |      10.5% |
| [css-tricks.com](https://css-tricks.com/)                       |         178 |                23.8% | **<ins>30.3%</ins>** |     12.1% |         11.5% |      13.0% |
| [developer.mozilla.org](https://developer.mozilla.org/en-US/)   |         115 | **<ins>43.3%</ins>** |                42.8% |     41.5% |         41.5% |      41.6% |
| [en.wikipedia.org](https://en.wikipedia.org/wiki/Main_Page)     |         253 |                12.5% | **<ins>12.7%</ins>** |      5.9% |          6.2% |       6.1% |
| [leanpub.com](https://leanpub.com/)                             |         735 |                 7.8% |  **<ins>8.4%</ins>** |      4.6% |          4.9% |       5.0% |
| [lafrenchtech.gouv.fr](https://lafrenchtech.gouv.fr/)           |           1 | **<ins>14.4%</ins>** |                 8.0% |      7.9% |          7.7% |       7.5% |
| [mastodon.social](https://mastodon.social/explore)              |          36 |  **<ins>9.8%</ins>** |                 9.7% |      5.5% |          8.3% |       9.1% |
| [edri.org](https://edri.org/)                                   |          87 | **<ins>35.3%</ins>** |                34.4% |     11.1% |         10.5% |      11.6% |
| [html.spec.whatwg.org](https://html.spec.whatwg.org/multipage/) |         152 |  **<ins>0.4%</ins>** |  **<ins>0.4%</ins>** |      0.3% |          0.2% |       0.3% |
| [github.com](https://github.com/)                               |         520 | **<ins>17.8%</ins>** |                17.7% |      4.7% |          4.3% |       4.4% |
| [w3.org](https://w3.org/)                                       |          49 | **<ins>28.2%</ins>** |                27.9% |     23.3% |         23.2% |      23.2% |
| [home.cern](https://home.cern/)                                 |         356 |                21.1% | **<ins>22.8%</ins>** |      6.8% |          8.1% |       8.3% |
| [stackoverflow.blog](https://stackoverflow.blog/)               |         133 |  **<ins>7.8%</ins>** |                 7.5% |      4.4% |          4.9% |       5.4% |
| [eff.org](https://eff.org/)                                     |          54 | **<ins>19.9%</ins>** |                18.6% |     13.7% |         12.6% |      13.2% |
| [apple.com](https://apple.com/)                                 |         256 | **<ins>10.8%</ins>** | **<ins>10.8%</ins>** |      7.6% |          6.8% |       6.5% |
| [weather.com](https://weather.com/)                             |         419 | **<ins>10.9%</ins>** |                10.3% |      8.7% |          8.4% |       8.5% |
| [un.org](https://un.org/en/)                                    |         160 | **<ins>45.6%</ins>** |                45.3% |     19.1% |         16.8% |      16.6% |
| [bbc.co.uk](https://bbc.co.uk/)                                 |         829 |  **<ins>8.2%</ins>** |                 7.8% |      4.7% |          6.4% |       6.6% |
| [faz.net](https://faz.net/aktuell/)                             |        1472 |                11.6% | **<ins>15.1%</ins>** |       N/A |          3.9% |       8.2% |
| [tc39.es](https://tc39.es/ecma262/)                             |        7647 |  **<ins>7.9%</ins>** |                 7.2% |      6.4% |          6.0% |       6.1% |
| **Avg. minify rate**                                            |             |            **18.5%** |            **19.0%** | **10.4%** |     **10.5%** |  **10.7%** |

Latest benchmarks: [https://github.com/maltsev/html-minifiers-benchmark](https://github.com/maltsev/html-minifiers-benchmark) (updated daily).
