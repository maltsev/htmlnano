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
