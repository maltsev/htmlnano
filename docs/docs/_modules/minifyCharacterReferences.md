### minifyCharacterReferences

Replaces HTML character references with shorter UTF-8 characters in text and attributes. For example, `&copy;` becomes `©` and `&#8212;` becomes `—`.

#### Options

- `true` (default) converts common named references and numeric references.
- `{ decodeAll: true }` (used by `max`) also considers less common names such as `&hearts;`.

htmlnano keeps references when decoding could change the meaning of the HTML. For example, it keeps `&lt;` in text and leaves `&amp;copy;` alone. In a URL, `?a=1&amp;b=2` can become `?a=1&b=2` because the following text can't form another character reference.

The module leaves unknown and incomplete references untouched. It skips raw text such as scripts and styles, as well as `<textarea>` and `<noscript>` content. It is disabled in XML mode.

#### Example

Source:

```html
<p title="a &mdash; b">Copyright &copy; 2024 &#8212; the end&hellip;</p>
```

Minified:

```html
<p title="a — b">Copyright © 2024 — the end…</p>
```
