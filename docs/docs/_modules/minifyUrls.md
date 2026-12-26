### minifyUrls

Shortens URLs with [relateurl](https://www.npmjs.com/package/relateurl). Install `srcset` for responsive images and `terser` for `javascript:` URLs.

```bash
npm install --save-dev relateurl terser srcset
```

#### Options

Pass the page's full URL as a string or a `URL` object. No preset enables this module because htmlnano needs the page URL to calculate relative paths.

htmlnano skips documents with `<base href>`. It leaves canonical links, fragments such as `#top` and query strings such as `?page=2` alone.

#### Example

This example shortens a link relative to the page at `https://example.com/foo/baz/`.

```js
const output = await htmlnano.minify(html, { minifyUrls: 'https://example.com/foo/baz/' });
```

Source:

```html
<a href="https://example.com/foo/bar">bar</a>
```

Minified:

```html
<a href=../bar>bar</a>
```
