# HTML-only benchmark correctness

The November 11, 2026 run used HTML Minifier 5.1.0 and htmlnano 3.6.1. It reported 10.4% and 9.0% raw reductions across 124 pages. Summing the rounded per-page sizes gives an approximate 598 KiB gap. The repository excludes the downloaded inputs and minified outputs, so the published sizes cannot tell us how much of that gap came from behavior-changing options. [Results](https://github.com/j9t/minifier-benchmarks/blob/7f99f18a3c79403eb35fbade41719326992960fe/site/data/html.json) · [Lockfile](https://github.com/j9t/minifier-benchmarks/blob/7f99f18a3c79403eb35fbade41719326992960fe/package-lock.json) · [Ignored files](https://github.com/j9t/minifier-benchmarks/blob/7f99f18a3c79403eb35fbade41719326992960fe/.gitignore)

## Browser reproductions

I applied the published settings to both the locked versions and the current releases as of November 28, HTML Minifier 5.4.2 and htmlnano 3.7.0. Headless Chrome 158.0.8127.38 loaded each fragment in a standards-mode document with default styles, JavaScript disabled, and network requests blocked. I read `document.body.innerText` and queried the parsed DOM. [HTML Minifier config](https://github.com/j9t/minifier-benchmarks/blob/7f99f18a3c79403eb35fbade41719326992960fe/html-minifier.config.json) · [HTML-only overrides](https://github.com/j9t/minifier-benchmarks/blob/7f99f18a3c79403eb35fbade41719326992960fe/src/minifiers.js)

| Fixture | Source and htmlnano (both releases and local build) | HTML Minifier (both releases) | Setting responsible |
| --- | --- | --- | --- |
| [Adjacent outputs](../test/fixtures/benchmark-correctness/inline-separator.html) | `First Last` | `FirstLast` | `collapseInlineTagWhitespace` |
| [No-break space](../test/fixtures/benchmark-correctness/no-break-space.html) | `one \u00a0 two` | `one\u00a0two` | `collapseNoBreakSpaces` |
| [Empty timestamp](../test/fixtures/benchmark-correctness/empty-element.html) | `time[itemprop=datePublished]` with `datetime="2026-11-11"` | Element absent | `removeEmptyElements` |
| [Empty title](../test/fixtures/benchmark-correctness/empty-attribute.html) | `span.getAttribute('title')` returns `""`, which suppresses the inherited title | Returns `null`, allowing inheritance | `removeEmptyAttributes` |

The preservation profile below recovered the source observations in both versions of HTML Minifier. It still omitted the eligible `</p>`, unquoted values such as `itemprop=datePublished`, and serialized the empty value as `title`. Chrome parsed that attribute as present with an empty value. [HTML Standard on title inheritance](https://html.spec.whatwg.org/multipage/dom.html#the-title-attribute) · [HTML Standard on microdata values](https://html.spec.whatwg.org/multipage/microdata.html#values)

With HTML Minifier 5.1.0 on the fresh Register page, switching on `removeEmptyElements` removed 250 empty `time` elements with `datetime` and `itemprop` from the parsed output. This count came from parsing both outputs with parse5.

## Size comparison

I fetched the November 11 URL list on November 28, 2026 with the published user agent (`minifier-benchmarks/0.0`) and followed redirects. Mada Masr, SitePoint, and The Left returned HTTP 403 on both attempts. The 121 responses used in every profile totaled 42,439,378 bytes. I compared raw UTF-8 output bytes, with original bytes counted for any failed or empty output, as in the published scoring.

The changes to HTML Minifier’s benchmark options were cumulative and applied to every page.

| Step | Options disabled |
| --- | --- |
| Keep rendered separators | `collapseInlineTagWhitespace`, `collapseNoBreakSpaces` |
| Also keep empty elements | `removeEmptyElements` |
| Also keep observable attributes | `collapseAttributeWhitespace`, `collapseBooleanAttributes`, `removeEmptyAttributes`, `removeDefaultTypeAttributes`, `removeRedundantAttributes` |

The htmlnano preservation profile used its HTML-only max settings with empty-element removal and attribute removal, normalization, and value-list rewriting disabled. The separate syntax-only profile enabled optional-tag omission and attribute unquoting for both tools. See the [measurement script](../test/fixtures/benchmark-correctness/measure.mjs) for the options and byte calculation.

| Profile | Raw bytes, published versions | Raw bytes, current versions |
| --- | ---: | ---: |
| HTML Minifier benchmark | 38,108,659 | 38,108,702 |
| Keep rendered separators | 38,109,917 | 38,109,963 |
| Also keep empty elements | 38,819,640 | 38,819,595 |
| Also keep observable attributes | 39,095,825 | 39,095,780 |
| HTML Minifier syntax only | 41,456,842 | 41,456,842 |
| htmlnano benchmark | 38,648,471 | 38,648,471 |
| htmlnano preservation | 39,322,053 | 39,322,053 |
| htmlnano syntax only | 41,492,007 | 41,492,007 |

The two syntax options saved 2.32% in HTML Minifier and 2.23% in htmlnano. Starting from the published versions’ HTML Minifier settings on the fresh inputs, keeping separators added 1,258 bytes, keeping empty elements added another 709,723 bytes, and keeping attributes added another 276,185 bytes. These are net effects of the option groups in the given order. The groups can interact, and the empty-element total includes deletions of both meaningful and dispensable elements. The size comparison makes no claim about full behavior equivalence on the 121 pages.

With the published versions on the fresh inputs, HTML Minifier led htmlnano by 539,812 bytes (527 KiB). Applying the preservation profile to HTML Minifier alone put htmlnano ahead by 447,354 bytes (437 KiB). Applying preservation profiles to both gave HTML Minifier a 226,228-byte lead (221 KiB), with reductions of 7.88% and 7.35%. Among the five local HTML-only tools, HTML Minifier and htmlnano went from first and second to second and fourth when both used preservation settings. The other three used their original settings and measured 7.92% for `@swc/html`, 7.55% for `minify-html`, and 6.70% for Minimize. The current releases produced the same ordering.

## Rerun

Check out [benchmark revision 7f99f18](https://github.com/j9t/minifier-benchmarks/tree/7f99f18a3c79403eb35fbade41719326992960fe), run `npm ci` there, and populate `input/<site name>.html` with the UTF-8 responses from its `sites.json`. Copy `measure.mjs` into that checkout and run `node measure.mjs`. To use the current releases, copy the script to a separate directory with `html-minifier@5.4.2` and `htmlnano@3.7.0` installed and pass the published checkout path as its argument. The other local comparators still come from the published lockfile.

## Upstream report draft

### HTML-only ranking includes rendered text changes and removal of machine-readable markup

The default-layout and DOM differences below reproduce with HTML Minifier 5.1.0 and 5.4.2. Each input only needs the options shown.

| Input | Options | Expected and observed |
| --- | --- | --- |
| `<p><output>First</output> <output>Last</output></p>` | `{ collapseWhitespace: true, collapseInlineTagWhitespace: true }` | Expected Chrome `innerText` of `First Last`. Observed `FirstLast`. |
| `<p>one &nbsp; two</p>` | `{ collapseWhitespace: true, collapseNoBreakSpaces: true }` | Expected ASCII spaces beside U+00A0. Observed both removed. |
| `<div itemscope>News<time itemprop="datePublished" datetime="2026-11-11"></time></div>` | `{ removeEmptyElements: true }` | Expected the timestamp selector and attributes to survive. Observed `<div itemscope>News</div>`. |
| `<div title="Parent"><span title="">Child</span></div>` | `{ removeEmptyAttributes: true }` | Expected `getAttribute('title')` on the span to return `""`. Observed `null`, which changes title inheritance. |

Could the HTML-only leaderboard apply one preservation-oriented configuration across the corpus or show an additional comparison with those transformations disabled? The spacing flags account for little of the measured difference, while preserving empty elements changes the ranking on the fresh crawl. For HTML Minifier itself, could empty elements carrying machine-readable attributes and empty `title` overrides be retained under their respective options?
