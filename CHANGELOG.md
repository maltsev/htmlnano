# Change Log

All notable changes to this project will be documented in this file.
This project adheres to [Semantic Versioning](http://semver.org/).

## [4.0.1] - 2027-01-02

### Fixed
* Preserve required child elements in `removeEmptyElements` [#488].
* Preserve opening tag names when end tags contain whitespace ([GHSA-h466-r33p-f5vh](https://github.com/maltsev/htmlnano/security/advisories/GHSA-h466-r33p-f5vh)).
* Discard attributes from ignored nested forms ([GHSA-7w7w-8g2x-5q2p](https://github.com/maltsev/htmlnano/security/advisories/GHSA-7w7w-8g2x-5q2p)).
* Escape text at boundaries where markup is discarded ([GHSA-vmqh-7rp3-m28g](https://github.com/maltsev/htmlnano/security/advisories/GHSA-vmqh-7rp3-m28g)).
* Keep `</noscript>` escaped in rewritten attribute values ([GHSA-672g-8436-4q23](https://github.com/maltsev/htmlnano/security/advisories/GHSA-672g-8436-4q23)).
* Preserve HTML scope in inline foreign content and retain the first occurrence of duplicate attributes ([GHSA-q87c-q65r-5f2w](https://github.com/maltsev/htmlnano/security/advisories/GHSA-q87c-q65r-5f2w)).
* End HTML CDATA declarations at the first `>` ([GHSA-pfxf-qjwv-xhmq](https://github.com/maltsev/htmlnano/security/advisories/GHSA-pfxf-qjwv-xhmq)).
* Preserve `noscript` boundaries during parsing and minification ([GHSA-x82j-45hf-559h](https://github.com/maltsev/htmlnano/security/advisories/GHSA-x82j-45hf-559h)).

## [4.0.0] - 2026-12-29

See the [v3 to v4 migration guide](https://htmlnano.netlify.app/migration/v3-to-v4). CLI commands are unchanged.

### Breaking changes

* Replace `htmlnano.process()` with the named export `minify(html, options)`. It resolves to an HTML string.
* Drop PostHTML plugin support. Custom modules now use htmlnano’s own tree format.
* CSS minification now requires `cssnano@10` and `postcss@^8.5.35`. PurgeCSS users need `purgecss@9`.
* Comment patterns and callbacks now receive only the comment body.
* Rename `'agressive'` to `'aggressive'` in `minifyAttributes.redundantWhitespaces`.

### Added

* Work directly with HTML trees using `parse()`, `walk()`, `walkElements()`, `minifyTree()`, and `render()`.

## [3.8.0] - 2026-12-13

### Changed

* Collapse CSS whitespace in `style` attributes.
* Self-close empty SVG and MathML elements.
* Shorten resource URLs when a shorter form resolves to the same resource.

### Fixed

* Fix `<textarea>` parsing in the JavaScript API and CLI [#480].
* Preserve CSS in declarative shadow roots.

## [3.7.0] - 2026-11-13

### Added

* Added JSON attribute minification with automatic detection and support in the `max` preset.

### Fixed

* Preserved raw-text protection when reusing plugins concurrently ([see the report](https://github.com/maltsev/htmlnano/security/advisories/GHSA-5h5v-qw87-94vx)).

## [3.6.1] - 2026-10-11

### Fixed

* Prevent crashes on tagless nodes during native template minification.
* Preserve unparseable CSS instead of aborting HTML minification, including CSS rejected by PurgeCSS or cssnano selector parsers.
* Protect serialized SVG markup from content hooks and safely minify bare SVG CDATA scripts.
* Retain `<head>` boundaries before head-compatible sibling elements.
* Preserve inline scripts when Terser encounters parse errors.
* Keep lexical declarations in separate script units to avoid scope conflicts.
* Retain encoded ampersands before sequences resembling numeric character references.

## [3.6.0] - 2026-10-11

### Added

* `removeOptionalTags: { removeStartTags: false }` to omit end tags while keeping explicit start tags.
* `normalizeDoctype: 'html5'` to normalize short HTML5 doctypes without changing document mode.

### Changed

* Enable optional attribute quote removal, conservative end-tag omission, and HTML5 doctype normalization in `safe` and `ampSafe`. These presets preserve browser-parsed HTML behavior, not source serialization or XHTML/XML compatibility.
* Improve CSS minification performance through job deduplication, lazy processor initialization, and batching of inline styles with the default cssnano preset [#400].
* Skip character-reference decoding checks for attributes without ampersands [#462].

### Fixed

* Preserve significant whitespace and word separators around inline, custom, and non-rendering elements; keep whitespace-only elements [#463], [#465].
* Preserve custom-element and AMP attribute values, meaningful empty attributes, enumerated states, and repeated `ping` URLs.
* Preserve script execution order and stylesheet cascade/CSP boundaries when merging scripts and styles.
* Preserve event-handler semantics and escaping, respect script types and external sources, and prevent script breakouts.
* Preserve JSON numeric precision, negative zero, and duplicate keys; limit JSON minification to script elements.
* Preserve shared SVG IDs and definitions, and skip unsafe optimization of embedded HTML [#464].
* Preserve URL destinations, `srcset` candidates, meta refresh targets, and `javascript:` execution semantics.
* Prevent character-reference decoding and comment/element/tag removal from introducing markup or changing literal text. Preserve template and conditional-comment parsing boundaries.
* Preserve Astro hydration comments in safe mode [#273] and fix stateful comment regex matching.
* Preserve required XML quotes and namespace attributes, duplicate attribute order, and context-sensitive optional tags across repeated minification.
* Preserve used CSS selectors and definitions during unused-CSS removal; isolate custom cssnano configurations across supported versions.

### Documentation and testing

* Split module documentation into individual files; add HTML DOM equivalence checks, expand fuzz coverage, and test cssnano 7–9 compatibility in CI.

### Upgrade notes

Default output changes. To retain the previous quote, tag, and doctype settings, pass `{ removeAttributeQuotes: false, removeOptionalTags: false, normalizeDoctype: false }`. Correctness fixes may still require snapshot updates.

## [3.5.1] - 2026-09-12

### Fixed

* Fixed CommonJS imports [#458].

## [3.5.0] - 2026-09-08

### Added

* Add `--no-config-search` to disable CLI configuration discovery.
* Support omitting optional end tags in `removeOptionalTags` [#29].
* Allow `removeEmptyElements.removeWithAttributes` to accept `presentational` or a custom attribute allow-list. The lossy `presentational` mode is enabled in the `max` preset.

### Changed

* Decode additional safe character references in `minifyCharacterReferences`; `decodeAll` supports the full HTML named-reference table.
* Remove JavaScript legal comments in the `max` preset. Configure `minifyJs` to retain them if required.
* Collapse whitespace in `srcset` and `imagesrcset` attributes using spec-compliant parsing.
* Remove redundant `dir="ltr"` from the root `<html>` element.
* Document security risks from script execution in `removeUnusedCss` with uncss and executable patterns in `removeComments`.

### Fixed

* Continue `removeOptionalTags` traversal through tagless nodes created by other PostHTML plugins.
* Preserve `</p>` when required at the end of a table cell.
* Prevent `collapseWhitespace: "all"` from joining words across inline-element boundaries while still removing redundant spaces.
* Apply safe inline-style `cssnano` exclusions to every preset, preventing isolated `style` attributes from corrupting z-index, grid, and animation identifiers.
* Preserve empty structural, form, media, interactive, slot, iframe, canvas, and table elements whose presence remains meaningful.
* Avoid decoding character references inside comments.
* Restrict module and preset lookups to own properties.

## [3.4.1] - 2026-08-31

### Changed

* Upgraded to `cssnano` 9 [#457].

### Fixed

* Correctly handle isolated scopes when merging `<style>` and `<script>` elements [#456].
* Preserve escaped `<` characters when using `minifyJson`.

## [3.4.0] - 2026-07-12

This release adds several new modules and optimizations. A few of them change the minified output of the default `safe` preset (all producing semantically-equivalent HTML) — see **Changed** below so nothing surprises you in a diff. No configuration options were removed and existing configs keep working.

### Added

* `minifyCharacterReferences` module — decodes HTML character references to shorter UTF-8 characters (e.g. `&mdash;` → `—`, `&#x2014;` → `—`) in text and attribute values. Enabled in the `safe` preset; never decodes syntactically required references (`&amp;`, `&lt;`, `&gt;`, `&quot;`) and skips `script`/`style`/`textarea` content. `max` preset runs it with `{ decodeAll: true }`.
* `normalizeDoctype` module (`max` preset only) — rewrites legacy XHTML/HTML4 doctypes to the short `<!doctype html>`.
* `removeXmlLeftovers` module (`max` preset only) — removes XHTML-era leftovers: `xmlns="http://www.w3.org/1999/xhtml"` on `<html>` and `xml:lang` when a matching `lang` attribute is present.
* `minifyAttributes` now minifies `<meta name="viewport">` `content` (under the existing `metaContent` option), e.g. `width=device-width, initial-scale=1.0` → `width=device-width,initial-scale=1`.
* `minifyUrls` now strips default ports (`:80` for http, `:443` for https) and trailing empty `?`/`#`, including inside `srcset`.
* `normalizeAttributeValues` and `removeRedundantAttributes` now handle the `fetchpriority` attribute (`high`/`low`/`auto`) on `img`, `link` and `script`.
* CLI: multiple input files and glob patterns, plus `--output-dir <dir>` (preserves relative structure) and `--in-place`. Single-file and stdin/stdout usage is unchanged. Adds `tinyglobby` as a dependency.

### Changed

* `minifyCharacterReferences` is on by default in the `safe` preset, so entity-heavy documents now produce different (shorter) bytes.
* `mergeStyles` no longer merges `<style>` tags across an intervening stylesheet source (a `<link rel="stylesheet">` or a `<style>` with different `media`). This preserves CSS source-order / cascade correctness; only contiguous same-group styles are merged.
* `collapseWhitespace` now preserves whitespace in elements (and their subtrees) carrying an inline `style` with `white-space: pre` / `pre-wrap` / `pre-line` / `break-spaces`, matching how `<pre>` is treated.
* `collapseBooleanAttributes` now collapses `popover="auto"` to bare `popover` and recognizes the declarative shadow DOM booleans `shadowrootclonable`, `shadowrootdelegatesfocus`, `shadowrootserializable`.
* `removeComments` in `safe` mode now preserves license comments (`<!--! ... -->`), matching the `/*! ... */` convention used by Terser and cssnano.
* `custom` functions that return a Promise are now awaited, including multiple promise-returning functions applied in order.

### Deprecated

* `redundantWhitespaces: 'agressive'` — use the correctly-spelled `'aggressive'`. The old value still works as an alias and will be kept for backwards compatibility.

### Fixed

* `collapseBooleanAttributes` no longer collapses `hidden="until-found"` to bare `hidden` — `until-found` is a distinct state and is now preserved.
* Fixed the `redundantWhitespaces` option to accept the correctly-spelled `'aggressive'` (see Deprecated).
* Fixed package `exports` so TypeScript consumers get the correct type declarations for ESM and CommonJS under modern (`node16`/`bundler`) resolution; the previous map pointed ESM consumers at CommonJS `.d.ts` files. Validated in CI with `publint` and `@arethetypeswrong/cli`.

## [3.3.2] - 2026-05-21

### Fixed

* Restored compatibility with both `cssnano` 7 and 8 by widening the peer dependency range [#434].

## [3.3.1] - 2026-05-17

### Fixed

* Fixed `cssnano` version in `peerDependencies` [#432].

## [3.3.0] - 2026-05-16

### Changed

* Upgraded to `cssnano@8`.

## [3.2.1] - 2026-04-20

### Changed

* Improved `minifyCss` performance by initializing cssnano only once [#400].
* Reduced aggressive cssnano transforms for inline CSS in `minifyCss` to avoid non-relevant minifications [#400].

### Fixed

* Removed peer dependency type imports from public declaration files, fixing TypeScript type usage without requiring peer dependency types to be installed [#425].
* Corrected the `safe` preset typing for `minifyJson` to use its supported boolean form, improving TypeScript compatibility.

## [3.2.0] - 2026-03-01

### Changed

* Refactor attribute normalization and sorting to avoid code duplication.
* Make `max` preset more aggresive.
* Use `purgeCSS` and default tool in `removeUnusedCss`.

### Fixed

* Handle exceptions raised by Terser.

## [3.1.0] - 2026-02-03

This release touches almost the whole htmlnano code.
Minifier modules are fully covered by tests, and many new edge cases were added, so I don’t expect regressions, but please be aware.

### Added

* `minifyHtmlTemplate` module to minify HTML inside template containers [#11].
* `removeEmptyElements` module [#8].
* `minifyAttributes` improvements: new module for meta refresh optimization and options for redundant whitespace handling [#37].
* `removeComments` now supports a regex string in JSON config [#255].
* Fallback SVG optimization.

### Changed

* Upgrade to PurgeCSS v8.
* Expanded and hardened behavior across all minifier modules.
* Updated SVGO peer dependency range to `^4.0.0` and synced peer/dev versions [#394].

### Fixed

* `minifyJs` preserves single quotes in handler attributes [#41].
* `minifyJs` now pushes event-handler minification promises correctly [#398].
* Fixed `removeUnusedCss` option typings [#401].

## [3.0.0] - 2025-12-22

### Changed

* SVGO has been upgraded to v4, which includes [some breaking changes](https://svgo.dev/docs/migrations/migration-from-v3-to-v4/). This is the main reason for the major version bump in this release of htmlnano.

### Added

* [CLI version](https://htmlnano.netlify.app/usage#cli)

## [2.1.5] - 2025-09-19

### Fixed

* Broken CommonJS import ([#373])

## [2.1.4] - 2025-09-05

### Fixed

* Broken import ([#342])

## [2.1.3] - 2025-09-03

### Changed

* Migrate to TypeScript ([#336])
* Remove `docs/` from the npm package.

## [2.1.2] - 2025-04-30

### Added

* `skipInternalWarnings` flag to avoid `console.warn` output [#293]

### Fixed

* Use Node.js `sort` instead of `timsort` [#328]

## [2.1.1] - 2024-04-28

### Fixed

* Downlevel-revealed closing comment being deleted in safe mode [#278]

## [2.1.0] - 2023-10-19

### Added

* Convert htmlnano to ES Modules [#260]

### Fixed

* Collapse white spaces according to specs [#257]

## [2.0.4] - 2023-04-15

### Fixed

* Should not minify `<script>` and `<style>` with SRI [#220]
* Should not merge `<style>` or `<script>` with SRI [#220]
* Should not minify json with SRI [#220]

## [2.0.3] - 2022-11-13

### Added

* Minify function for `HtmlMinimizerWebpackPlugin`

### Fixed

* `collapseWhitespace`: handle textNode when comment is preserved [#184]
* `minifyUrls`: srcset & javascript: url [#185]
* Correct missing value default usage
* `collapseBooleanAttributes`: empty string attributes
* Guard type of attributes' value [#195]
* Do not choke on svg error [#197]

### Changed

* Minify based on invalid value default
* Avoid hardcoding preset keys

## [2.0.2] - 2022-04-06

### Fixed

* JSON-LD crash [#182]

## [2.0.1] - 2022-04-04

**This version contains a critical bug [#182].**
**Don't use it.**

### Changed

* Speed improvements [#127]
* Fix `<img sizes>` [#180]

## [2.0.0] - 2022-01-12

*The major version has to be released because of vulnerability in PostCSS (see [#165])*

### Changed

* Support optional dependencies [#168] (`minifyUrl`, `minifyJs`, `removeUnusedCss`, `minifyCss`). *This might be a breaking change for you*. Check the docs: <https://github.com/maltsev/htmlnano/pull/168/files>
* Disable `mergeScripts` & `mergeStyles` in the safe preset [#170].

## [1.1.1] - 2021-09-19

This version fixes fatal errors introduced in [1.1.0].

## [1.1.0] - 2021-09-19

*This version contains fatal errors. Please use [1.1.1] instead.*

### Added

* Collapse missing value default attribute in `removeRedundantAttributes` [#158].
* New `normalizeAttributeValues` module to normalize casing of attribute values [#163].
* Custom matcher for `removeComments` [#156].

### Changed

* Remove more empty attributes in `removeEmptyAttributes` [#161].
* Enhance collapse whitespace in `collapseWhitespace` [#145].
* `minifyJs` and `minifyUrls` enhancement [#159].
* Enhance attribute collapse whitespace in `collapseAttributeWhitespace` [#157].

## [1.0.1] - 2021-09-11

### Added

* Support of [@novaatwarren/uncss](https://github.com/novaatwarren/uncss) fork [#154]

### Changed

* SVGO plugins configuration [#153]

## [1.0.0] - 2021-04-17

After more than 4 years of development, it's time to release a stable [1.0.0](https://github.com/maltsev/htmlnano/releases/tag/1.0.0) version 🎉

It doesn't contain anything new from the previous [0.2.9](https://github.com/maltsev/htmlnano/releases/tag/0.2.9) release.
We just did a major upgrade of two dependencies: [PurgeCSS](https://purgecss.com/) and [SVGO](https://github.com/svg/svgo),
which changed their config format.
Thus we have to do a major release of `htmlnano`.

You can safely upgrade to `htmlnano@1.0.0` if you don't pass any config to `minifySvg` or `removeUnusedCss` (while used with PurgeCSS) modules.
Otherwise, you have to adapt the config according to the new [PurgeCSS@3](https://github.com/FullHuman/purgecss/releases/tag/v3.0.0) and [SVGO@2](https://github.com/svg/svgo/releases/tag/v2.0.0) config format.

## [0.2.9] - 2021-04-11

### Added

* `minifyConditionalComment` support `<html>` [#125].
* Minify JS within `<script type="module">` [#135].

### Fixed

* `collapseWhitespaces` around comment [#120].
* handle `CDATA` inside script correctly [#122].
* Minify SVG correctly [#129].

### Changed

* Upgrade to terser@5 (JS minification).

## [0.2.8] - 2020-11-15

### Added

* [`removeOptionalTags`](https://github.com/maltsev/htmlnano#removeoptionaltags) [#110].
* [`sortAttributes`](https://github.com/maltsev/htmlnano#removeoptionaltags) [#113].
* `source[src]` and `srcset` support to `minifyUrls` [#117].
* [`minifyConditionalComments`](https://github.com/maltsev/htmlnano#minifyconditionalcomments) [#119].

### Changed

* Sort by frequency `sortAttributesWithLists` [#111].
* Strip more spaces in `collapseWhitespace` [#112].
* Remove `loading="eager"` from `<img>` and `<iframe>` [#114].
* Remove redundant `type` from `<script>` [#114].
* Strip whitespaces between textnode and element [#116].

## [0.2.7] - 2020-10-17

### Added

* More aggressive whitespace removal option [#90].
* Cloudflare SSE support to `removeComments` [#94].
* Improve compression ratio by sorting attribute values [#95].
* New `minifyUrls` module [#98].
* New `removeAttributeQuotes` module [#104].
* Remove `type=text/css` for `link[rel=stylesheet]` [#102].
* Collapse `crossorigin` attributes [#107].
* Exclude excerpt comment for common CMS [#108].

### Fixed

* Keep JS inside SVG wrapped in `//<![CDATA[ //]]` [#88].

## [0.2.6] - 2020-07-15

### Added

* Let PostHTML options to be passed.

### Fixed

* `<script>` tags merging without content.

## [0.2.5] - 2019-11-09

### Added

* Option to remove unused CSS using PurgeCSS [#84].

### Fixed

* Keep the order of inline and external JS [#80].

## [0.2.4] - 2019-07-11

### Fixed

* Remove crossorigin from boolean attribute [#78], [#79].
* Disable SVGO plugin convertShapeToPath in safe preset [#76].

## [0.2.3] - 2019-02-14

### Fixed

* Keep `<g>` in SVG by default [#71].

## [0.2.2] - 2019-01-03

### Added

* `removeUnusedCss` module [#36].

### Fixed

* Bug when `tag === false` [#66].
* Add `crossorigin` to boolean attributes [#67].

## [0.2.1] - 2018-12-01

### Fixed

* Disable JS minifying on AMP pages [#65].

## [0.2.0] - 2018-09-14

### Breaking changes

* The API of `minifyCss` module has been changed since `cssnano` has been updated to version 4, which has a different API. Check the following resources for more info:
  * [htmlnano docs](https://github.com/maltsev/htmlnano#minifycss)
  * [cssnano docs](https://cssnano.co/guides/presets)
  * Diff of commit [979f2c](https://github.com/maltsev/htmlnano/commit/979f2c821892c9e979e8b85f74ed0394330fceaf) with the changes of related docs.

### Added

* Add presets [#64].
* Add `collapseAttributeWhitespace` module for collapsing spaces in list-like attributes [#25].
* Add `deduplicateAttributeValues` module for de-duplicating values in list-like attributes [#39].
* Better support for AMP pages [#59].
* Collapse whitespaces between top-level tags [#24].

### Changed

* Improve whitespace normalization using `normalize-html-whitespace` [#21].

### Fixed

* Don't collapse `visible="false"` attributes in A-Frame pages [#62].

## [0.1.10] - 2018-08-03

### Fixed

* Merging `<script>` tags without leading `;` [#55].

## [0.1.9] - 2018-04-29

### Fixed

* Default minification options safety [#50].

## [0.1.8] - 2018-04-17

### Fixed

* ES6+ minification [#48].

## [0.1.7] - 2018-03-13

### Fixed

* Update dependencies which also fixes the SVG minification bug [#47].

## [0.1.6] - 2017-06-27

### Fixed

* "Not a function" error [#42].

## [0.1.5] - 2016-04-24

### Added

* Minify SVG [#28].
* Merge `<script>` [#19].

### Changed

* Remove redundant `type="submit"` from `<button>` [#31].

### Fixed

* Windows build [#30].

## [0.1.4] - 2016-02-16

### Added

* Minify JSON.
* Merge multiple `<style>` into one.
* Collapse boolean attributes.
* Remove redundant attributes.
* HTML minifiers benchmark [#22].

### Changed

* Expand list of JSON-like mime types [#20].

## [0.1.3] - 2016-02-09

### Fixed

* Don't alter HTML comments inside not relevant modules [#17].

## [0.1.2] - 2016-02-07

### Fixed

* Don't remove conditional comments in safe mode [#13].
* Downgrade: `String.startsWith -> String.search`.

## [0.1.1] - 2016-01-31

### Added

* Minify CSS inside `<style>` tags and `style` attributes.
* Minify JS inside `<script>` tags and `on*` attributes.

### Changed

* Remove attributes that contains only white spaces.

[4.0.1]: https://github.com/maltsev/htmlnano/compare/4.0.0...4.0.1
[4.0.0]: https://github.com/maltsev/htmlnano/compare/3.8.0...4.0.0
[3.8.0]: https://github.com/maltsev/htmlnano/compare/3.7.0...3.8.0
[3.7.0]: https://github.com/maltsev/htmlnano/compare/3.6.1...3.7.0
[3.6.1]: https://github.com/maltsev/htmlnano/compare/3.6.0...3.6.1
[3.6.0]: https://github.com/maltsev/htmlnano/compare/3.5.1...3.6.0
[3.5.1]: https://github.com/maltsev/htmlnano/compare/3.5.0...3.5.1
[3.5.0]: https://github.com/maltsev/htmlnano/compare/3.4.1...3.5.0
[3.4.1]: https://github.com/maltsev/htmlnano/compare/3.4.0...3.4.1
[3.4.0]: https://github.com/maltsev/htmlnano/compare/3.3.2...3.4.0
[3.3.2]: https://github.com/maltsev/htmlnano/compare/3.3.1...3.3.2
[3.3.1]: https://github.com/maltsev/htmlnano/compare/3.3.0...3.3.1
[3.3.0]: https://github.com/maltsev/htmlnano/compare/3.2.1...3.3.0
[3.2.1]: https://github.com/maltsev/htmlnano/compare/3.2.0...3.2.1
[3.2.0]: https://github.com/maltsev/htmlnano/compare/3.1.0...3.2.0
[3.1.0]: https://github.com/maltsev/htmlnano/compare/3.0.0...3.1.0
[3.0.0]: https://github.com/maltsev/htmlnano/compare/2.1.5...3.0.0
[2.1.5]: https://github.com/maltsev/htmlnano/compare/2.1.4...2.1.5
[2.1.4]: https://github.com/maltsev/htmlnano/compare/2.1.3...2.1.4
[2.1.3]: https://github.com/maltsev/htmlnano/compare/2.1.2...2.1.3
[2.1.2]: https://github.com/maltsev/htmlnano/compare/2.1.1...2.1.2
[2.1.1]: https://github.com/maltsev/htmlnano/compare/2.1.0...2.1.1
[2.1.0]: https://github.com/maltsev/htmlnano/compare/2.0.4...2.1.0
[2.0.4]: https://github.com/maltsev/htmlnano/compare/2.0.3...2.0.4
[2.0.3]: https://github.com/maltsev/htmlnano/compare/2.0.2...2.0.3
[2.0.2]: https://github.com/maltsev/htmlnano/compare/2.0.1...2.0.2
[2.0.1]: https://github.com/maltsev/htmlnano/compare/2.0.0...2.0.1
[2.0.0]: https://github.com/maltsev/htmlnano/compare/1.1.1...2.0.0
[1.1.1]: https://github.com/maltsev/htmlnano/compare/1.1.0...1.1.1
[1.1.0]: https://github.com/maltsev/htmlnano/compare/1.0.1...1.1.0
[1.0.1]: https://github.com/maltsev/htmlnano/compare/1.0.0...1.0.1
[1.0.0]: https://github.com/maltsev/htmlnano/compare/0.2.9...1.0.0
[0.2.9]: https://github.com/maltsev/htmlnano/compare/0.2.8...0.2.9
[0.2.8]: https://github.com/maltsev/htmlnano/compare/0.2.7...0.2.8
[0.2.7]: https://github.com/maltsev/htmlnano/compare/0.2.6...0.2.7
[0.2.6]: https://github.com/maltsev/htmlnano/compare/0.2.5...0.2.6
[0.2.5]: https://github.com/maltsev/htmlnano/compare/0.2.4...0.2.5
[0.2.4]: https://github.com/maltsev/htmlnano/compare/0.2.3...0.2.4
[0.2.3]: https://github.com/maltsev/htmlnano/compare/0.2.2...0.2.3
[0.2.2]: https://github.com/maltsev/htmlnano/compare/0.2.1...0.2.2
[0.2.1]: https://github.com/maltsev/htmlnano/compare/0.2.0...0.2.1
[0.2.0]: https://github.com/maltsev/htmlnano/compare/0.1.10...0.2.0
[0.1.10]: https://github.com/maltsev/htmlnano/compare/0.1.9...0.1.10
[0.1.9]: https://github.com/maltsev/htmlnano/compare/0.1.8...0.1.9
[0.1.8]: https://github.com/maltsev/htmlnano/compare/0.1.7...0.1.8
[0.1.7]: https://github.com/maltsev/htmlnano/compare/0.1.6...0.1.7
[0.1.6]: https://github.com/maltsev/htmlnano/compare/0.1.5...0.1.6
[0.1.5]: https://github.com/maltsev/htmlnano/compare/0.1.4...0.1.5
[0.1.4]: https://github.com/maltsev/htmlnano/compare/0.1.3...0.1.4
[0.1.3]: https://github.com/maltsev/htmlnano/compare/0.1.2...0.1.3
[0.1.2]: https://github.com/maltsev/htmlnano/compare/0.1.1...0.1.2
[0.1.1]: https://github.com/maltsev/htmlnano/compare/0.1.0...0.1.1

[#488]: https://github.com/maltsev/htmlnano/issues/488
[#480]: https://github.com/maltsev/htmlnano/issues/480
[#465]: https://github.com/maltsev/htmlnano/issues/465
[#464]: https://github.com/maltsev/htmlnano/issues/464
[#463]: https://github.com/maltsev/htmlnano/issues/463
[#462]: https://github.com/maltsev/htmlnano/issues/462
[#458]: https://github.com/maltsev/htmlnano/issues/458
[#457]: https://github.com/maltsev/htmlnano/issues/457
[#456]: https://github.com/maltsev/htmlnano/issues/456
[#434]: https://github.com/maltsev/htmlnano/issues/434
[#432]: https://github.com/maltsev/htmlnano/issues/432
[#425]: https://github.com/maltsev/htmlnano/issues/425
[#401]: https://github.com/maltsev/htmlnano/issues/401
[#400]: https://github.com/maltsev/htmlnano/issues/400
[#398]: https://github.com/maltsev/htmlnano/issues/398
[#394]: https://github.com/maltsev/htmlnano/issues/394
[#373]: https://github.com/maltsev/htmlnano/issues/373
[#342]: https://github.com/maltsev/htmlnano/issues/342
[#336]: https://github.com/maltsev/htmlnano/issues/336
[#328]: https://github.com/maltsev/htmlnano/issues/328
[#293]: https://github.com/maltsev/htmlnano/issues/293
[#278]: https://github.com/maltsev/htmlnano/issues/278
[#273]: https://github.com/maltsev/htmlnano/issues/273
[#260]: https://github.com/maltsev/htmlnano/issues/260
[#257]: https://github.com/maltsev/htmlnano/issues/257
[#255]: https://github.com/maltsev/htmlnano/issues/255
[#220]: https://github.com/maltsev/htmlnano/issues/220
[#197]: https://github.com/maltsev/htmlnano/issues/197
[#195]: https://github.com/maltsev/htmlnano/issues/195
[#185]: https://github.com/maltsev/htmlnano/issues/185
[#184]: https://github.com/maltsev/htmlnano/issues/184
[#182]: https://github.com/maltsev/htmlnano/issues/182
[#180]: https://github.com/maltsev/htmlnano/issues/180
[#170]: https://github.com/maltsev/htmlnano/issues/170
[#168]: https://github.com/maltsev/htmlnano/issues/168
[#165]: https://github.com/maltsev/htmlnano/issues/165
[#163]: https://github.com/maltsev/htmlnano/issues/163
[#161]: https://github.com/maltsev/htmlnano/issues/161
[#159]: https://github.com/maltsev/htmlnano/issues/159
[#158]: https://github.com/maltsev/htmlnano/issues/158
[#157]: https://github.com/maltsev/htmlnano/issues/157
[#156]: https://github.com/maltsev/htmlnano/issues/156
[#154]: https://github.com/maltsev/htmlnano/issues/154
[#153]: https://github.com/maltsev/htmlnano/issues/153
[#145]: https://github.com/maltsev/htmlnano/issues/145
[#135]: https://github.com/maltsev/htmlnano/issues/135
[#129]: https://github.com/maltsev/htmlnano/issues/129
[#127]: https://github.com/maltsev/htmlnano/issues/127
[#125]: https://github.com/maltsev/htmlnano/issues/125
[#122]: https://github.com/maltsev/htmlnano/issues/122
[#120]: https://github.com/maltsev/htmlnano/issues/120
[#119]: https://github.com/maltsev/htmlnano/issues/119
[#117]: https://github.com/maltsev/htmlnano/issues/117
[#116]: https://github.com/maltsev/htmlnano/issues/116
[#114]: https://github.com/maltsev/htmlnano/issues/114
[#113]: https://github.com/maltsev/htmlnano/issues/113
[#112]: https://github.com/maltsev/htmlnano/issues/112
[#111]: https://github.com/maltsev/htmlnano/issues/111
[#110]: https://github.com/maltsev/htmlnano/issues/110
[#108]: https://github.com/maltsev/htmlnano/issues/108
[#107]: https://github.com/maltsev/htmlnano/issues/107
[#104]: https://github.com/maltsev/htmlnano/issues/104
[#102]: https://github.com/maltsev/htmlnano/issues/102
[#98]: https://github.com/maltsev/htmlnano/issues/98
[#95]: https://github.com/maltsev/htmlnano/issues/95
[#94]: https://github.com/maltsev/htmlnano/issues/94
[#90]: https://github.com/maltsev/htmlnano/issues/90
[#88]: https://github.com/maltsev/htmlnano/issues/88
[#84]: https://github.com/maltsev/htmlnano/issues/84
[#80]: https://github.com/maltsev/htmlnano/issues/80
[#79]: https://github.com/maltsev/htmlnano/issues/79
[#78]: https://github.com/maltsev/htmlnano/issues/78
[#76]: https://github.com/maltsev/htmlnano/issues/76
[#71]: https://github.com/maltsev/htmlnano/issues/71
[#67]: https://github.com/maltsev/htmlnano/issues/67
[#66]: https://github.com/maltsev/htmlnano/issues/66
[#65]: https://github.com/maltsev/htmlnano/issues/65
[#64]: https://github.com/maltsev/htmlnano/issues/64
[#62]: https://github.com/maltsev/htmlnano/issues/62
[#59]: https://github.com/maltsev/htmlnano/issues/59
[#55]: https://github.com/maltsev/htmlnano/issues/55
[#50]: https://github.com/maltsev/htmlnano/issues/50
[#48]: https://github.com/maltsev/htmlnano/issues/48
[#47]: https://github.com/maltsev/htmlnano/issues/47
[#42]: https://github.com/maltsev/htmlnano/issues/42
[#41]: https://github.com/maltsev/htmlnano/issues/41
[#39]: https://github.com/maltsev/htmlnano/issues/39
[#37]: https://github.com/maltsev/htmlnano/issues/37
[#36]: https://github.com/maltsev/htmlnano/issues/36
[#31]: https://github.com/maltsev/htmlnano/issues/31
[#30]: https://github.com/maltsev/htmlnano/issues/30
[#29]: https://github.com/maltsev/htmlnano/issues/29
[#28]: https://github.com/maltsev/htmlnano/issues/28
[#25]: https://github.com/maltsev/htmlnano/issues/25
[#24]: https://github.com/maltsev/htmlnano/issues/24
[#22]: https://github.com/maltsev/htmlnano/issues/22
[#21]: https://github.com/maltsev/htmlnano/issues/21
[#20]: https://github.com/maltsev/htmlnano/issues/20
[#19]: https://github.com/maltsev/htmlnano/issues/19
[#17]: https://github.com/maltsev/htmlnano/issues/17
[#13]: https://github.com/maltsev/htmlnano/issues/13
[#11]: https://github.com/maltsev/htmlnano/issues/11
[#8]: https://github.com/maltsev/htmlnano/issues/8
