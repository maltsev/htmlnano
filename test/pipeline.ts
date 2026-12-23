import { expect } from 'expect';
import fs from 'node:fs';
import path from 'node:path';
import nodeProcess from 'node:process';
import { parse, serialize } from 'parse5';
import { parser, presets, process, render } from '../dist/index.mjs';
import type { HtmlnanoOptions } from '../dist/index.mjs';

describe('module pipeline', () => {
    for (const name of ['safe', 'ampSafe', 'max'] as const) {
        it(`keeps ${name} independent of preset key order`, async () => {
            const input = '<!DOCTYPE html><html class=""><head>'
                + '<style>.used { color: #ff0000 }</style><style>.unused { color: blue }</style>'
                + '</head><body><ul><li class="used">one</li><li>two</li></ul>'
                + '<script>var a = 1;</script><script>var b = 2;</script></body></html>';
            const preset = presets[name];
            const reversed = Object.fromEntries(Object.entries(preset).reverse());
            const options = { skipConfigLoading: true };
            const expected = await process(input, options, preset);
            const actual = await process(input, options, reversed);
            expect(actual.html).toBe(expected.html);
            const explicit = await process(input, { ...options, removeOptionalTags: false }, preset);
            expect(serialize(parse(actual.html))).toBe(serialize(parse(explicit.html)));
        });
    }

    it('uses the final quote style for each concurrent character reference visit', async () => {
        const options = Object.freeze({
            skipConfigLoading: true,
            minifyCharacterReferences: true,
            custom(tree, _options, context) {
                if (tree[0].type === 'element' && tree[0].tag === 'p') context.renderOptions.quoteStyle = 1;
            }
        } satisfies HtmlnanoOptions);
        const results = await Promise.all(['p', 'b'].map(tag =>
            process(`<${tag} title="it&apos;s"></${tag}>`, options, {})));
        expect(results.map(result => result.html)).toEqual([
            '<p title=\'it&#39;s\'></p>',
            `<b title="it's"></b>`
        ]);
    });

    it('keeps the inherited SVG namespace when running a parsed template subtree', async () => {
        const input = '<svg><g><linearGradient gradientUnits="userSpaceOnUse"></linearGradient></g></svg>';
        const result = await process(input, {
            skipConfigLoading: true,
            minifyHtmlTemplate: [{ tag: 'g' }]
        }, {}, { lowerCaseTags: true, lowerCaseAttributeNames: true });
        expect(result.html).toBe(input);
    });

    it('renders only string-backed bodies before the public result is read', async () => {
        const rendered: string[] = [];
        const matcher = /never/;
        matcher.test = function (tag) {
            rendered.push(tag);
            return false;
        };
        const input = '<template><i></i></template><script type="text/html"><b></b></script>'
            + '<!--[if IE]><u></u><![endif]-->';
        const result = await process(input, {
            skipConfigLoading: true,
            minifyHtmlTemplate: true,
            minifyConditionalComments: true
        }, {}, { singleTags: [matcher] });
        expect(rendered).toEqual(['u', 'b']);
        expect(result.html).toBe(input);
        expect(rendered).toEqual(['u', 'b', 'template', 'i', 'script']);
    });

    it('loads configuration once and schedules each nested body once', async () => {
        const cwd = nodeProcess.cwd();
        const dir = fs.mkdtempSync(path.join(cwd, 'dist/nested-'));
        const runs: string[] = [];
        try {
            nodeProcess.chdir(dir);
            fs.writeFileSync('.htmlnanorc.cjs', `
                require('node:fs').appendFileSync('loads', 'x');
                module.exports = { minifyHtmlTemplate: true, minifyConditionalComments: true };
            `);
            const input = '<main><template><template><b>nested</b></template></template>'
                + '<template><i>sibling</i><!--[if IE]><EM ID="a"></EM><![endif]--></template>'
                + '<script type="text/html"><P ID="b"></P><!--[if IE]><U>raw</U><![endif]--></script></main>';
            const result = await process(input, {
                custom(tree, options, context) {
                    const first = tree[0];
                    if (first.type !== 'element') throw new Error('Expected an element');
                    runs.push(first.tag);
                    expect(context.parserOptions.lowerCaseTags).toBe(true);
                    expect(context.renderOptions.quoteStyle).toBe(1);
                    expect(context.state.recoveredStyles).toBeUndefined();
                    if (first.tag === 'main') {
                        expect(options.minifyHtmlTemplate).toBe(true);
                        expect(options.minifyConditionalComments).toBe(true);
                    } else {
                        context.parserOptions.lowerCaseTags = false;
                        context.renderOptions.quoteStyle = 2;
                        context.state.recoveredStyles = new WeakSet();
                        options.minifyHtmlTemplate = false;
                        options.minifyConditionalComments = false;
                    }
                }
            }, {}, { lowerCaseTags: true, lowerCaseAttributeNames: true, quoteStyle: 1 });
            expect(fs.readFileSync('loads', 'utf8')).toBe('x');
            expect(runs.sort()).toEqual(['em', 'i', 'main', 'p', 'template', 'u']);
            expect(result.html).toBe('<main><template><template><b>nested</b></template></template>'
                + '<template><i>sibling</i><!--[if IE]><em id="a"></em><![endif]--></template>'
                + `<script type='text/html'><p id="b"></p><!--[if IE]><u>raw</u><![endif]--></script></main>`);
        } finally {
            nodeProcess.chdir(cwd);
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('disables CSS removal only for shadow root children and their hidden comments', async () => {
        const css = '<style>.dynamic{color:red}</style>';
        const hidden = `<!--[if IE]>${css}<![endif]-->`;
        const shadow = `<template shadowrootmode="open">${css}${hidden}</template>`;
        const result = await process(shadow + `<template>${css}</template>` + hidden, {
            skipConfigLoading: true,
            minifyHtmlTemplate: true,
            minifyConditionalComments: true,
            removeUnusedCss: { tool: 'purgeCSS' }
        }, {});
        expect(result.html).toBe(shadow + '<template></template><!--[if IE]><![endif]-->');
    });

    it('isolates protected content and recovered styles across documents and nested templates', async () => {
        const options = Object.freeze({
            skipConfigLoading: true,
            minifyCharacterReferences: true,
            minifyHtmlTemplate: true,
            minifyCss: Object.freeze({ recoverSyntaxErrors: true }),
            removeUnusedCss: Object.freeze({ tool: 'purgeCSS' })
        } satisfies HtmlnanoOptions);
        const malformed = '<style>.dynamic {color: green;--bad name: red;}</style>';
        const repaired = '<style>.dynamic {color: green;}</style>';
        const protectedHtml = '<iframe><b title="&copy;">&copy;</b></iframe>';
        const ordinary = '<b title="&copy;">&copy;</b>';
        const decoded = '<b title="©">©</b>';
        const [first, second] = await Promise.all([
            process(`<template><template>${malformed}${protectedHtml}</template></template>${ordinary}`, options, {}),
            process(`<template><template>${repaired}${ordinary}</template></template>${malformed}`, options, {})
        ]);
        expect(first.html).toBe(`<template><template>${repaired}${protectedHtml}</template></template>${decoded}`);
        expect(second.html).toBe(`<template><template>${decoded}</template></template>${repaired}`);
        // The same nodes are ordinary, valid CSS on the next invocation.
        const repeated = await process(first.tree, options, {});
        expect(repeated.html).toBe(`<template><template>${protectedHtml}</template></template>${decoded}`);
    });

    it('decodes attributes before classifying script content in either option order', async () => {
        const input = '<script TYPE="application&#47;json">{ "x": 1 }</script>';
        for (const options of [
            { minifyJson: true, minifyCharacterReferences: true },
            { minifyCharacterReferences: true, minifyJson: true }
        ]) {
            const result = await process(input, { ...options, skipConfigLoading: true }, {});
            expect(result.html).toBe('<script TYPE="application/json">{"x":1}</script>');
        }
    });

    it('awaits CSS analysis and plugin replacements before visitors and tag omission', async () => {
        const replacement = '<html class=""><head></head><body><ul><li>a</li></ul></body></html>';
        const options: HtmlnanoOptions = {
            skipConfigLoading: true,
            custom: [
                async (tree, resolved, context) => {
                    expect(context.options).toBe(resolved);
                    expect(render(tree)).toBe('<p>one</p><p>two</p>');
                    await Promise.resolve();
                    return parser(replacement);
                },
                (tree) => {
                    expect(render(tree)).toBe(replacement);
                    tree.unshift({ type: 'doctype', value: '<!doctype html>' });
                }
            ],
            removeOptionalTags: true,
            removeEmptyAttributes: true,
            removeUnusedCss: { tool: 'purgeCSS' }
        };
        const input = '<style>.unused{color:red}</style><p>one</p><p>two</p>';
        const result = await process(input, options, {});
        expect(result.html).toBe('<!doctype html><ul><li>a</ul>');
        expect(serialize(parse(result.html))).toBe(serialize(parse('<!doctype html>' + replacement.replace(' class=""', ''))));
    });
});
