### removeAttributeQuotes

All presets remove quotes when HTML allows it. Values containing spaces still need quotes.

Set `removeAttributeQuotes: false` to keep quotes around attribute values. If you also use `processOptions.quoteAllAttributes: true`, only `removeAttributeQuotes: { force: true }` overrides it. XML mode always keeps quotes.

#### Example

Source:

```html
<div class="foo" title="hello world"></div>
```

Minified:

```html
<div class=foo title="hello world"></div>
```
