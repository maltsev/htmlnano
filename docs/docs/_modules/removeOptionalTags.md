### removeOptionalTags

Omits [optional HTML tags](https://html.spec.whatwg.org/multipage/syntax.html#optional-tags) that browsers can infer from the surrounding markup.

- `{ removeStartTags: false }` (used by `safe` and `ampSafe`) removes only optional end tags, such as `</li>` between list items.
- `true` (used by `max`) also removes optional start tags, such as `<html>`, `<head>` and `<body>`.
- `false` keeps both start and end tags.

Start tags with attributes always stay. Whitespace and comments can also prevent htmlnano from omitting a tag.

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
