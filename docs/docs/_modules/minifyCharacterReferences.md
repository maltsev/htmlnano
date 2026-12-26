### minifyCharacterReferences

Replaces HTML character references with shorter UTF-8 characters in text and attributes. For example, `&copy;` becomes `©` and `&#8212;` becomes `—`.

#### Options

- `true` (default) converts common named references and numeric references.
- `{ decodeAll: true }` (used by `max`) also considers less common names such as `&hearts;`.

htmlnano keeps references when decoding could change the meaning of the HTML. For example, it keeps `&lt;` in text and leaves `&amp;copy;` alone. It skips script, style and textarea content.

#### Example

Source:

```html
<p title="a &mdash; b">Copyright &copy; 2024 &#8212; the end&hellip;</p>
```

Minified:

```html
<p title="a — b">Copyright © 2024 — the end…</p>
```
