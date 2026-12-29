### minifyUrls

Shortens URLs with [relateurl](https://www.npmjs.com/package/relateurl). Install `srcset` for responsive images and `terser` for `javascript:` URLs.

```bash
npm install --save-dev relateurl terser srcset
```

#### Options

The module is disabled in all presets. Enable it by passing the page's URL as a string or a `URL` object. Setting `minifyUrls: true` has no effect.

htmlnano skips documents with `<base href>`. It leaves canonical links, fragments such as `#top` and query strings such as `?page=2` alone.

#### URL handling

- Pass the full page URL, including the path. A trailing slash changes how browsers resolve relative links.
- The module preserves explicit resources such as `index.html` and skips rewrites that would change the destination.
- With `srcset` installed, htmlnano also shortens individual image candidates in `srcset` and `imagesrcset` while keeping their width or pixel density descriptors.
- Schemes such as `mailto:`, `tel:` and `data:` are left intact. With Terser installed, htmlnano can minify the code in `javascript:` URLs.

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
