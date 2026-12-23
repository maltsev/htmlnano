### removeAttributeQuotes

Remove quotes around attributes when possible, see
[HTML Standard - 12.1.2.3 Attributes - Unquoted attribute value syntax](https://html.spec.whatwg.org/multipage/syntax.html#attributes-2).

This module is enabled by the `safe` preset, inherited by `ampSafe`, and remains
enabled in `max`. It only removes quotes when the renderer considers
them optional and its configuration permits unquoted attributes.
In `xmlMode`, the renderer always quotes attribute values, even with
`force: true` or `quoteAllAttributes: false`.
When quotes are required, literal quote delimiters are escaped as needed to
preserve the value and prevent it from introducing additional attributes.

#### Options

- `force` — if `true`, forces `quoteAllAttributes` to `false` even when explicitly set to `true`.

#### Example

Source:

```html
<div class="foo" title="hello world"></div>
```

Minified:

```html
<div class=foo title="hello world"></div>
```

#### Renderer options

By default, the renderer chooses the shorter escaped form for each quoted
value, preferring double quotes on ties. This applies to JSON and event
handlers too. Set `quoteStyle` to `0` for automatic selection, `1` for single
quotes, or `2` for double quotes. Set `replaceQuote: true` to encode literal
double quotes as `&quot;` even inside single-quoted values.

With `removeAttributeQuotes: true`, htmlnano preserves an explicit
`quoteAllAttributes: true` in the fourth argument to `htmlnano.process()`.
Use `force: true` to remove optional quotes even with that setting.

```js
const html = '<div class="foo"></div>';
const processOptions = { quoteAllAttributes: true };

const quoted = await htmlnano.process(html, {}, undefined, processOptions);
// quoted.html is '<div class="foo"></div>'

const unquoted = await htmlnano.process(html, {
    removeAttributeQuotes: { force: true }
}, undefined, processOptions);
// unquoted.html is '<div class=foo></div>'
```
