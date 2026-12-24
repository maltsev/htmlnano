# Migrating from v3 to v4

htmlnano now parses HTML directly with htmlparser2. If you only use the CLI,
check the [optional dependencies](#optional-dependencies) and your config file.
JavaScript callers also need to update the entry point.

## Minify a string

In v3, `process` returned an object with an `html` property.

```js
import htmlnano, { presets } from 'htmlnano';

const result = await htmlnano.process(input, options, presets.max, {
    lowerCaseTags: true
});
const output = result.html;
```

In v4, `minify` resolves to the HTML string. Move the preset and processing
options into the second argument.

```js
import { minify, presets } from 'htmlnano';

const output = await minify(input, {
    ...options,
    preset: presets.max,
    processOptions: { lowerCaseTags: true }
});
```

For CommonJS, use `const { minify, presets } = require('htmlnano')`.
Omit `preset` to use the configured preset or the safe default. Use
`preset: {}` and `skipConfigLoading: true` to enable only the modules you pass.

## Keep an existing PostHTML pipeline

Remove the `htmlnano(options)` plugin and the `htmlnano.parser` override.
Run the remaining PostHTML plugins first, then pass the serialized result to
htmlnano. This keeps the two tree formats separate.

```js
import posthtml from 'posthtml';
import { minify } from 'htmlnano';

const result = await posthtml(plugins).process(input);
const output = await minify(result.html, options);
```

If htmlnano was your only plugin, call `minify` directly.

## Update tree transforms

| v3 | v4 |
| --- | --- |
| `htmlnano.parser(input)` | `parse(input)` returns a plain array |
| `tree.walk(callback)` | `walk(tree, callback)` or `walkElements(tree, callback)` |
| `node.content` | `node.children` on an element |
| A string child | `{ type: 'text', value: 'Hello' }` for text |
| A comment with delimiters | `{ type: 'comment', value: ' note ' }` for `<!-- note -->` |
| A bare attribute | `true` in `node.attrs`, distinct from an empty string |

Custom functions can edit the tree in place or return a replacement array.
Use `null` in a walk callback to remove a node. Elements keep their original
name spelling by default.

```js
import { decodeAttribute, encodeAttribute, minify, walkElements } from 'htmlnano';

const output = await minify(input, {
    custom(tree) {
        walkElements(tree, node => {
            const title = node.attrs.title;
            if (typeof title === 'string') {
                node.attrs.title = encodeAttribute(decodeAttribute(title) + ' & more');
            }
        });
    }
});
```

The parser preserves character references even if you pass `decodeEntities: true`.
Decode a value only when you need to edit its meaning. The renderer handles
attribute delimiters. See [Usage](./usage#working-with-a-tree) for the
`parse`, `minifyTree` and `render` workflow and how to match quote settings.

## Optional dependencies

For CSS minification, install `cssnano@10` and `postcss@^8.5.35`. Remove
`preset: 'default'` from cssnano settings and migrate preset tuples to
`disable` and `options`. See [minifyCss](./modules#minifycss) for examples.
If you use the PurgeCSS backend for unused CSS removal, upgrade to `purgecss@9`.
