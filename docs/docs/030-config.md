# Config

To share settings between JavaScript and the CLI, create `.htmlnanorc.json` in your project.

```json
{
    "preset": "max",
    "collapseWhitespace": "conservative",
    "removeComments": false
}
```

You can also use `htmlnano.config.js` or the `htmlnano` key in `package.json`.
htmlnano searches the working directory and its parents.

## Override settings in JavaScript

Options passed to `minify()` take priority over the config file, which takes priority over the [preset](./presets). Each option replaces the entire previous value, including any nested settings.

For example, with the file above, this call uses `max` and conservative whitespace handling, but removes all comments.

```js
import { minify } from 'htmlnano';

const output = await minify(html, { removeComments: 'all' });
```

## Choose a config file

Pass `configPath` in JavaScript or `-c` on the command line.

```js
const output = await minify(html, { configPath: 'config.json' });
```

```bash
npx htmlnano index.html -c config.json
```

## Disable config discovery

**Only load trusted config files.** JavaScript configs can run code during your build. In an untrusted directory, turn off automatic lookup.

```js
const output = await minify(html, { skipConfigLoading: true });
```

```bash
npx htmlnano index.html --no-config-search
```

The CLI still loads a file you explicitly name with `-c`.

## Optional dependency warnings

If htmlnano warns about a missing package, install it or disable the [module](./modules) that needs it. For example, set `minifySvg: false` if you don't need SVG optimization.

`skipInternalWarnings: true` silences warnings. The affected optimizations are still skipped.
