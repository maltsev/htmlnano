import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { minify } from 'html-minifier';
import * as htmlnano from 'htmlnano';

const checkout = resolve(process.argv[2] ?? '.');
const { createMinifiers } = await import(pathToFileURL(resolve(checkout, 'src/minifiers.js')).href);
const config = JSON.parse(await readFile(resolve(checkout, 'html-minifier.config.json'), 'utf8'));
const htmlOnly = {
    minifyCSS: false, minifyJS: false, minifyJSON: false, minifySVG: false, minifyURLs: false, removeUnusedCSS: false
};
const benchmark = { ...config, ...htmlOnly };
const keepSpacing = { ...benchmark, collapseInlineTagWhitespace: false, collapseNoBreakSpaces: false };
const keepElements = { ...keepSpacing, removeEmptyElements: false };
const preserve = {
    ...keepElements,
    collapseAttributeWhitespace: false,
    collapseBooleanAttributes: false,
    removeEmptyAttributes: false,
    removeDefaultTypeAttributes: false,
    removeRedundantAttributes: false
};
const nanoHtmlOnly = {
    minifyCss: false, minifyJs: false, minifyJson: false, minifySvg: false, minifyHtmlTemplate: false, removeUnusedCss: false
};
const nanoPreserve = {
    ...nanoHtmlOnly,
    removeEmptyElements: false,
    collapseAttributeWhitespace: false,
    collapseBooleanAttributes: false,
    removeEmptyAttributes: false,
    removeRedundantAttributes: false,
    removeXmlLeftovers: false,
    normalizeAttributeValues: false,
    deduplicateAttributeValues: false,
    minifyAttributes: false,
    sortAttributesWithLists: false
};
const syntax = { removeAttributeQuotes: true, removeOptionalTags: true };
const syntaxOnly = { ...syntax, continueOnParseError: true, continueOnMinifyError: true };

const { swchtml, minifyhtml, minimize } = createMinifiers({ isHtmlOnly: true, minifierConfig: config });
const profiles = {
    'HTML Minifier benchmark': input => minify(input, { ...benchmark }),
    'HTML Minifier keeps spacing': input => minify(input, { ...keepSpacing }),
    'HTML Minifier also keeps elements': input => minify(input, { ...keepElements }),
    'HTML Minifier also keeps attributes': input => minify(input, { ...preserve }),
    'HTML Minifier syntax only': input => minify(input, { ...syntaxOnly }),
    'htmlnano benchmark': async input => (await htmlnano.process(input, nanoHtmlOnly, htmlnano.presets.max)).html,
    'htmlnano preservation': async input => (await htmlnano.process(input, nanoPreserve, htmlnano.presets.max)).html,
    'htmlnano syntax only': async input => (await htmlnano.process(input, {}, syntax)).html,
    '@swc/html': input => swchtml.minify(input),
    'minify-html': (_input, buffer) => minifyhtml.minify(buffer),
    minimize: input => minimize.minify(input)
};

const inputDir = resolve(checkout, 'input');
const files = (await readdir(inputDir)).filter(file => file.endsWith('.html')).sort();
const rows = Object.fromEntries(Object.keys(profiles).map(name => [name, { bytes: 0, failures: 0 }]));
let originalBytes = 0;

for (const file of files) {
    const buffer = await readFile(resolve(inputDir, file));
    const input = buffer.toString('utf8');
    originalBytes += buffer.length;
    for (const [name, run] of Object.entries(profiles)) {
        const row = rows[name];
        try {
            const output = await run(input, buffer);
            if (!output.length) throw new Error('Empty output');
            row.bytes += Buffer.byteLength(output);
        } catch (error) {
            console.error(file, name, error);
            row.bytes += buffer.length;
            row.failures++;
        }
    }
}
console.log(`${files.length} pages, ${originalBytes} input bytes`);
for (const row of Object.values(rows)) {
    row.reduction = ((1 - row.bytes / originalBytes) * 100).toFixed(3) + '%';
}
console.table(rows);
