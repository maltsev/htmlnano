### removeXmlLeftovers

Removes the XHTML namespace declaration from `<html>` and drops `xml:lang` when it matches `lang` on the same element.

The namespace must match `http://www.w3.org/1999/xhtml` exactly. Namespace declarations on `<svg>` and `<math>` are preserved.
Language comparisons ignore case, so `lang="en"` and `xml:lang="EN"` count as a match. If `lang` is missing, `xml:lang` stays.

Only `max` enables this module by default. Set it to `false` if you also serve the document as XHTML. It has no effect in XML mode.

#### Example

Source:

```html
<html xmlns="http://www.w3.org/1999/xhtml" lang="en" xml:lang="en"></html>
```

Minified:

```html
<html lang="en"></html>
```
