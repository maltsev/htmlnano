### normalizeDoctype

Shortens the doctype to `<!doctype html>`. It leaves documents without a doctype alone.

- `'html5'` (used by `safe` and `ampSafe`) only changes capitalization and spacing in an existing HTML5 doctype.
- `true` (used by `max`) also replaces legacy doctypes. This can switch older pages out of quirks mode and change their layout.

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
