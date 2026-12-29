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

Updated: 2026-12-29

[html-minifier-next]: https://www.npmjs.com/package/html-minifier-next/v/9.1.4
[htmlnano]: https://www.npmjs.com/package/htmlnano/v/3.8.0
[minify]: https://www.npmjs.com/package/@tdewolff/minify/v/2.24.8
[minify-html]: https://www.npmjs.com/package/@minify-html/node/v/0.18.1
[swc-html]: https://www.npmjs.com/package/@swc/html/v/1.16.32

| Website                                                         | Source (KB) | [html-minifier-next] |           [htmlnano] |  [minify] | [minify-html] | [swc-html] |
| --------------------------------------------------------------- | ----------: | -------------------: | -------------------: | --------: | ------------: | ---------: |
| [alistapart.com](https://alistapart.com/)                       |          67 |                26.2% | **<ins>38.7%</ins>** |      9.9% |         11.1% |      10.6% |
| [lafrenchtech.gouv.fr](https://lafrenchtech.gouv.fr/)           |           1 | **<ins>14.4%</ins>** |                 8.1% |      7.9% |          7.7% |       7.5% |
| [developer.mozilla.org](https://developer.mozilla.org/en-US/)   |         115 | **<ins>43.3%</ins>** |                42.8% |     41.5% |         41.5% |      41.6% |
| [en.wikipedia.org](https://en.wikipedia.org/wiki/Main_Page)     |         252 |                12.5% | **<ins>12.7%</ins>** |      5.9% |          6.2% |       6.1% |
| [css-tricks.com](https://css-tricks.com/)                       |         178 |                23.9% | **<ins>30.4%</ins>** |     12.1% |         11.5% |      13.1% |
| [html.spec.whatwg.org](https://html.spec.whatwg.org/multipage/) |         152 |  **<ins>0.4%</ins>** |  **<ins>0.4%</ins>** |      0.3% |          0.2% |       0.3% |
| [w3.org](https://w3.org/)                                       |          49 | **<ins>28.2%</ins>** |                27.9% |     23.3% |         23.2% |      23.2% |
| [mastodon.social](https://mastodon.social/explore)              |          36 |  **<ins>9.8%</ins>** |                 9.7% |      5.5% |          8.3% |       9.1% |
| [un.org](https://un.org/en/)                                    |         160 | **<ins>45.5%</ins>** |                45.0% |     19.0% |         16.7% |      16.5% |
| [edri.org](https://edri.org/)                                   |          87 | **<ins>35.3%</ins>** |                34.4% |     11.1% |         10.5% |      11.6% |
| [github.com](https://github.com/)                               |         519 | **<ins>17.8%</ins>** |                17.7% |      4.7% |          4.3% |       4.4% |
| [apple.com](https://apple.com/)                                 |         253 | **<ins>10.8%</ins>** | **<ins>10.8%</ins>** |      7.6% |          6.7% |       6.5% |
| [stackoverflow.blog](https://stackoverflow.blog/)               |         136 |  **<ins>7.7%</ins>** |  **<ins>7.7%</ins>** |      4.5% |          4.9% |       5.4% |
| [eff.org](https://eff.org/)                                     |          54 | **<ins>20.1%</ins>** |                18.6% |     13.7% |         12.7% |      13.3% |
| [weather.com](https://weather.com/)                             |         397 | **<ins>11.2%</ins>** |                10.4% |      8.9% |          8.5% |       8.7% |
| [home.cern](https://home.cern/)                                 |         356 |                21.1% | **<ins>22.7%</ins>** |      6.8% |          8.1% |       8.3% |
| [leanpub.com](https://leanpub.com/)                             |         731 |                 8.2% |  **<ins>8.6%</ins>** |      4.7% |          4.9% |       5.2% |
| [bbc.co.uk](https://bbc.co.uk/)                                 |         828 |  **<ins>8.3%</ins>** |                 8.2% |      4.8% |          6.5% |       6.6% |
| [faz.net](https://faz.net/aktuell/)                             |        1480 |                11.7% | **<ins>16.2%</ins>** |       N/A |          3.9% |       8.2% |
| [tc39.es](https://tc39.es/ecma262/)                             |        7647 |  **<ins>7.9%</ins>** |                 7.2% |      6.4% |          6.0% |       6.1% |
| **Avg. minify rate**                                            |             |            **18.6%** |            **19.0%** | **10.5%** |     **10.5%** |  **10.7%** |

Latest benchmarks: [https://github.com/maltsev/html-minifiers-benchmark](https://github.com/maltsev/html-minifiers-benchmark) (updated daily).
