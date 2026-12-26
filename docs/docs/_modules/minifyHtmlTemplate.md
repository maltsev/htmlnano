### minifyHtmlTemplate

Minifies HTML in `<template>` and common script templates such as `<script type="text/x-handlebars-template">` using your current settings.

#### Options

Use `true` for the built-in rules. An array replaces those rules. To keep them and add another template type, include `defaultTemplateRules`.

```js
import { defaultTemplateRules, minify } from 'htmlnano';

await minify(html, {
    minifyHtmlTemplate: [
        ...defaultTemplateRules,
        { tag: 'script', attrs: { type: 'text/x-my-template' } }
    ]
});
```

htmlnano skips external scripts and templates with an `integrity` attribute.

#### Example

Source:

```html
<script type="text/x-handlebars-template">
    <h1>{{title}}</h1>
</script>
```

Minified:

```html
<script type=text/x-handlebars-template><h1>{{title}}</h1></script>
```
