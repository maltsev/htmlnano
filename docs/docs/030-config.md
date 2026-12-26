# Config

You can pass options directly to `minify()` or share a configuration file between the JavaScript API and the CLI.

## Configuration files

htmlnano uses [cosmiconfig](https://github.com/cosmiconfig/cosmiconfig) to find your configuration.
The search starts in the working directory and continues up through its parents.
For example, a project can use `.htmlnanorc.json` to select the `max` preset while keeping HTML comments and conservative whitespace handling.

```json
{
    "preset": "max",
    "collapseWhitespace": "conservative",
    "removeComments": false
}
```

You can also use `htmlnano.config.js` or the `htmlnano` key in `package.json`.
Use a JavaScript config for options that JSON can't express, such as a function for [removeComments](./modules#removecomments).

## Configuration precedence

htmlnano selects the [preset](./presets) you pass to `minify()` or `--preset` first.
Otherwise, it uses the preset named in the config file, falling back to `safe`.

Settings apply in the following order, with later values taking precedence.

1. Module defaults from the selected preset.
2. Overrides from the config file.
3. Options passed directly to `minify()`.

Each override replaces the entire option. For example, passing `minifyJs: { mangle: false }`
also replaces any `minifyJs.format` settings from the preset or config file.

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

To check which packages a build needs, call `getRequiredOptionalDependencies()` with the same options you pass to `minify()`.
It accounts for your preset, config file and overrides, and lists required packages whether or not they're already installed.

```js
import { getRequiredOptionalDependencies, presets } from 'htmlnano';

const packages = getRequiredOptionalDependencies({
    preset: presets.safe,
    minifySvg: false,
    skipConfigLoading: true
});
// ['cssnano', 'postcss', 'terser']
```

`skipInternalWarnings: true` silences warnings about missing packages. Errors loading an installed package still fail the build.
