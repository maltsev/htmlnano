import assert from 'node:assert/strict';
import { createRequire, registerHooks } from 'node:module';

// Observe native package resolution before either entry point is loaded.
const loaded = new Set();
registerHooks({
    resolve(name, context, next) {
        loaded.add(name);
        return next(name, context);
    }
});

const esm = await import('htmlnano');
const require = createRequire(import.meta.url);
const commonjs = require('htmlnano');
assert.equal(typeof commonjs, 'object');
assert(!('default' in commonjs));
assert(!('default' in esm));
assert.deepEqual(Object.keys(commonjs).sort(), Object.keys(esm).sort());

const { process: minify } = esm;
const options = { skipConfigLoading: true, minifyCss: true, removeOptionalTags: true };
await minify('<p>Hello</p>', options, {});
for (const name of ['parse5', 'cssnano', 'terser', 'svgo', 'uncss', 'purgecss']) {
    assert(!loaded.has(name), name);
}
await minify('<svg><path></path></svg>', options, {});
assert(loaded.has('parse5'));

for (const api of [esm, commonjs]) {
    const input = '<template><!--[if IE]><p>A   B</p><![endif]--></template>';
    const result = await api.process(input, {
        skipConfigLoading: true,
        minifyHtmlTemplate: true,
        minifyConditionalComments: true,
        collapseWhitespace: 'conservative'
    }, {});
    assert.equal(result.html, '<template><!--[if IE]><p>A B</p><![endif]--></template>');
}
