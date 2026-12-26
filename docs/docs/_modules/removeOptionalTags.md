### removeOptionalTags

Omits [optional HTML tags](https://html.spec.whatwg.org/multipage/syntax.html#optional-tags) that browsers can infer from the surrounding markup.

- `{ removeStartTags: false }` (used by `safe` and `ampSafe`) removes only optional end tags, such as `</li>` between list items.
- `true` (used by `max`) also removes optional start tags, such as `<html>`, `<head>` and `<body>`.
- `false` keeps both start and end tags.

#### When can a tag be omitted?

- A start tag must have no attributes. For example, `<html lang="en">` stays even when the closing `</html>` can be omitted.
- Some end tags depend on the next element. A `</li>` can be omitted before another `<li>` or at the end of the list. An intervening comment or space can prevent omission.
- The `max` preset combines this module with [collapseWhitespace](./modules#collapsewhitespace) set to `'all'` to remove more of those gaps.

htmlnano also takes the document mode into account. For example, it keeps `</p>` before a table in quirks mode because browsers may otherwise place the table inside the paragraph.

#### Example

Source:

```html
<html><head><title>Title</title></head><body><ul><li>One</li><li>Two</li></ul></body></html>
```

Minified by the default `safe` preset:

```html
<html><head><title>Title</title><body><ul><li>One<li>Two</ul>
```

Minified by the `max` preset:

```html
<title>Title</title><ul><li>One<li>Two</ul>
```
