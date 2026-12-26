### normalizeDoctype

Shortens the doctype to `<!doctype html>`. It never adds a missing doctype.

#### Options

- `'html5'` (used by `safe` and `ampSafe`) only changes capitalization and spacing in an existing HTML5 doctype.
- `true` (used by `max`) also replaces legacy doctypes. This can switch older pages out of quirks mode and change their layout.
- `false` preserves the original declaration.

For documents with a legacy `PUBLIC` or `SYSTEM` identifier, use `'html5'` to retain the original document mode while still normalizing modern doctypes.

#### Example

Source:

```html
<!DOCTYPE   HTML >
<html></html>
```

Minified with either `'html5'` or `true`:

```html
<!doctype html>
<html></html>
```
