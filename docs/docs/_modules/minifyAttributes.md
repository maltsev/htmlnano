### minifyAttributes

Removes extra whitespace from attribute values and shortens refresh and viewport settings. For refresh redirects, htmlnano removes the `url=` prefix when the destination stays the same.
For viewport settings, it removes spaces around separators and trims trailing zeros in numeric values (`initial-scale=1.0` becomes `initial-scale=1`).

All presets enable `metaContent`. The `safe` and `ampSafe` presets use conservative whitespace handling, while `max` uses `'aggressive'`.

#### Options

- `metaContent` (`boolean`) - enable minification for `meta[http-equiv="refresh"]` and `meta[name="viewport"]` content.
- `redundantWhitespaces` - remove redundant whitespace from attribute values.
  - `safe` - collapse whitespace in list-like attributes and trim single-value attributes (similar to `collapseAttributeWhitespace`).
  - `aggressive` - also trims other attribute values.
  - `false` - disable this behavior.

#### Example

Source:

```html
<meta http-equiv="refresh" content=" 5; ">
<meta http-equiv="refresh" content="5; url=http://example.com/">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
```

Minified:

```html
<meta http-equiv="refresh" content="5">
<meta http-equiv="refresh" content="5; http://example.com/">
<meta name="viewport" content="width=device-width,initial-scale=1">
```
