# Migrating from v3 to v4

```bash
npm install htmlnano@4
```

If you use the CLI, your commands stay the same. Check your optional dependencies and configuration when upgrading.

## Optional dependencies

If you pass custom options to cssnano through `minifyCss` or to PurgeCSS through `removeUnusedCss`, check the option names and value formats against the versions below.

- **CSS** — Upgrade to `cssnano@10` and `postcss@^8.5.35`. Remove `preset: 'default'` from `minifyCss`. If you used a preset array, move plugin settings to `options` and list disabled plugins in `disable`. See [minifyCss](/next/modules#minifycss).
- **Unused CSS** — If you use PurgeCSS, upgrade to `purgecss@9`. See [removeUnusedCss](/next/modules#removeunusedcss) for an example and the options htmlnano ignores.

## JavaScript API

Replace `htmlnano.process()` with the named export `minify()`. It returns a promise that resolves to the HTML string. Move the third and fourth arguments into `preset` and `processOptions`.

```js
// v3
import htmlnano from 'htmlnano';

const result = await htmlnano.process(html, options, htmlnano.presets.max, { lowerCaseTags: true });
const output = result.html;
```

```js
// v4
import { minify, presets } from 'htmlnano';

const output = await minify(html, {
    ...options,
    preset: presets.max,
    processOptions: { lowerCaseTags: true }
});
```

For CommonJS, use `const { minify, presets } = require('htmlnano')`.

If you used htmlnano as a PostHTML plugin, remove it and the `htmlnano.parser` override. Run your other plugins first, then call `await minify(result.html, options)`.

## Configuration

- **Comments** — Patterns and callbacks now receive the comment body, including whitespace. To match `<!--noindex-->`, use `/^noindex$/`.
- **Attributes** — Replace the old spelling `'agressive'` with `'aggressive'` in `minifyAttributes.redundantWhitespaces`.
- **Custom modules** — v4 uses a different tree format. Replace `tree.walk()` with `walk(tree, callback)` and `node.content` with `node.children`. See [custom](/next/modules#custom).
