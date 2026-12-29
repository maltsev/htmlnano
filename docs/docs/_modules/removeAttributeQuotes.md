### removeAttributeQuotes

All presets remove quotes when HTML allows it. Values containing spaces still need quotes.

#### Options

- `true` removes optional quotes unless you explicitly set `processOptions.quoteAllAttributes: true`.
- `false` keeps quotes with the default output settings.
- `{ force: true }` overrides `quoteAllAttributes: true`. XML mode always requires quotes.

When a value needs quotes, htmlnano chooses the shorter escaped form, preferring double quotes on ties.
This is particularly useful for JSON attributes, where single quotes avoid escaping every double quote.
Use `processOptions.quoteStyle` to choose automatic selection (`0`), single quotes (`1`) or double quotes (`2`).

For example, if another tool expects double-quoted attributes, use both settings together.

```js
await htmlnano.minify(html, {
    removeAttributeQuotes: false,
    processOptions: { quoteStyle: 2 }
});
```

#### Example

Source:

```html
<div class="foo" title="hello world"></div>
```

Minified:

```html
<div class=foo title="hello world"></div>
```
