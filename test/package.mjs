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

const { minify } = esm;
const options = { skipConfigLoading: true, minifyCss: true, removeOptionalTags: true };
await minify('<p>Hello</p>', { ...options, preset: {} });
for (const name of ['parse5', 'cssnano', 'terser', 'svgo', 'uncss', 'purgecss']) {
    assert(!loaded.has(name), name);
}
await minify('<svg><path></path></svg>', { ...options, preset: {} });
assert(loaded.has('parse5'));

for (const api of [esm, commonjs]) {
    for (const removed of ['process', 'parser', 'createMinifier']) assert(!(removed in api));
    const processOptions = { lowerCaseTags: true, quoteAllAttributes: false, quoteStyle: 1 };
    const source = '<P id="a" title="two words"><!--drop-->one   two</P>';
    for (const preset of [undefined, api.presets.max, { removeComments: true }]) {
        const config = { preset, processOptions, skipConfigLoading: true, collapseWhitespace: 'aggressive' };
        const tree = api.parse(source, processOptions);
        const output = await api.minify(source, config);
        assert.equal(output, '<p id=a title=\'two words\'>one two</p>');
        assert.equal(await api.minifyTree(tree, config), tree);
        assert.equal(api.render(tree, processOptions), output);
    }

    const input = '<template><!--[if IE]><p>A   B</p><![endif]--></template>';
    const result = await api.minify(input, {
        preset: {},
        skipConfigLoading: true,
        minifyHtmlTemplate: true,
        minifyConditionalComments: true,
        collapseWhitespace: 'conservative'
    });
    assert.equal(result, '<template><!--[if IE]><p>A B</p><![endif]--></template>');
}

// Simulate absent optional packages without modifying node_modules.
const missing = new Set(['purgecss', 'uncss']);
const attempts = [];
registerHooks({
    resolve(name, context, next) {
        if (missing.has(name)) {
            attempts.push(name);
            throw Object.assign(new Error(`Cannot find package '${name}'`), { code: 'ERR_MODULE_NOT_FOUND' });
        }
        return next(name, context);
    }
});
const warnings = [];
const warn = console.warn;
try {
    console.warn = message => warnings.push(message);
    for (const tool of ['purgeCSS', 'uncss']) {
        for (const skipInternalWarnings of [false, true]) {
            const result = await minify('<style>a{color:red}</style><!--comment-->', {
                preset: {},
                skipConfigLoading: true, removeUnusedCss: { tool }, skipInternalWarnings, removeComments: true
            });
            assert.equal(result, '<style>a{color:red}</style>');
        }
    }
} finally {
    console.warn = warn;
}
assert.deepEqual(attempts, ['purgecss', 'purgecss', 'uncss', 'uncss']);
assert.equal(warnings.length, 2);
assert.match(warnings[0], /"purgecss".*"removeUnusedCss"/);
assert.match(warnings[1], /"uncss".*"removeUnusedCss"/);
