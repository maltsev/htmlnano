### minifyHtmlTemplate

Minifies HTML in `<template>` and common script templates such as `<script type="text/x-handlebars-template">` using your current settings.

#### Options

Use `true` for the built-in rules, which include `<template>` and common Handlebars, Mustache and AngularJS script types.
Each rule matches a tag and, optionally, a set of attributes. Matching a `type` ignores case and MIME parameters.

An array replaces those rules. To keep them and add another template type, include `defaultTemplateRules`.

```js
import { defaultTemplateRules, minify } from 'htmlnano';

await minify(html, {
    minifyHtmlTemplate: [
        ...defaultTemplateRules,
        { tag: 'script', attrs: { type: 'text/x-my-template' } }
    ]
});
```

For native `<template>` elements, the regular HTML modules already process the contents. This module applies your `collapseWhitespace` setting inside the template. For script templates, it minifies the embedded HTML with your current module settings.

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
