# Presets

A preset is a collection of [module settings](./modules). Start with `safe` unless you have a reason to change it.

- **`safe`** (default) aims to keep pages working the same in browsers. It can remove comments, empty attributes, optional quotes and optional end tags.
- **`ampSafe`** adapts `safe` for AMP pages. It handles AMP boolean attributes and leaves JavaScript alone.
- **`max`** also removes unused CSS, merges scripts and styles, and can omit start tags. Test your pages before deploying, especially if JavaScript adds classes or changes the page after it loads.

## Choose a preset

Use the preset name in a [config file](./config), for example `{ "preset": "ampSafe" }`. In JavaScript, pass the preset object.

```js
import { minify, presets } from 'htmlnano';

const output = await minify(html, { preset: presets.ampSafe });
```

## Override a preset

With `max`, htmlnano can remove [empty elements](./modules#removeemptyelements) such as carousel dots and strip [JavaScript license comments](./modules#legal-comments). To keep both, override those modules.

```js
const output = await minify(html, {
    preset: presets.max,
    removeEmptyElements: false,
    minifyJs: { format: { comments: 'some' } }
});
```

To run only the modules you choose, pass an empty preset and ignore config files.

```js
const output = await minify(html, {
    preset: {},
    skipConfigLoading: true,
    removeComments: 'all'
});
```
