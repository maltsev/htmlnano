### removeComments

The default `'safe'` setting removes ordinary HTML comments. It keeps conditional comments, `noindex` and `sse` markers, `more` excerpts, license comments starting with `<!--!` and Astro hydration comments.

Use `'all'` to remove every HTML comment, including these markers. This can break pages that rely on them. Use `false` to keep all comments.

The `max` preset uses `'all'`. If your framework relies on comment markers to hydrate server-rendered HTML, override `removeComments` before switching to `max`.

#### Example

Source with an ordinary comment and an excerpt marker

```html
<div><!-- draft -->Hello<!-- more --> world</div>
```

Minified with `removeComments: 'safe'`

```html
<div>Hello<!-- more --> world</div>
```

#### Remove matching comments

Pass a regular expression or a function that returns `true` for comments to remove. Both receive the text between `<!--` and `-->`, including whitespace.

```js
await htmlnano.minify(html, { removeComments: /^\s*TODO:/ });
```

In JSON, use a pattern string. This example removes `<!--noindex-->` and `<!--/noindex-->`.

```json
{
    "removeComments": "/^(\\/)?noindex$/"
}
```

Only use trusted patterns and functions. A malicious pattern can stall your build, and functions run with your build's permissions.
