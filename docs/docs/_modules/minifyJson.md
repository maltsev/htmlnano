### minifyJson

Minifies JSON in `<script>` tags with types such as `application/json` and `application/ld+json`. It preserves whitespace inside strings and skips invalid JSON and scripts with `integrity`.

#### Options

The `safe` and `ampSafe` presets minify JSON in scripts only. To include specific attributes, list their names.

```js
await htmlnano.minify(html, {
    minifyJson: { attributes: ['data-current-styles', 'data-current-context'] }
});
```

The `max` preset uses `{ autoDetect: true }` to look for JSON objects and arrays in all `data-*` attributes. If your code compares the original strings, set `minifyJson: true` to minify scripts only.

Attribute names in `attributes` are exact, case-insensitive matches. They can contain any JSON value, including numbers and strings. Automatic detection only selects objects and arrays, and only rewrites them when the resulting HTML is smaller.

The module preserves key order, duplicate keys and number spelling. In script content, it escapes `<` as `\u003C` so a string containing `</script>` can't close the surrounding element.

#### Script example

Source:

```html
<script type="application/ld+json; charset=UTF-8">
{
    "user": "me"
}
</script>
```

Minified:

```html
<script type="application/ld+json; charset=UTF-8">{"user":"me"}</script>
```

#### Attribute example

With the attribute options above:

```html
<section data-current-context='{ "message": "a  b", "count": 2 }'></section>
```

Minified (preserving both spaces in `"a  b"`):

```html
<section data-current-context='{"message":"a  b","count":2}'></section>
```
