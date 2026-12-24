import { createContext } from '../../src/context.ts';
import { expect } from 'expect';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CssSyntaxError } from 'postcss';
import { init } from '../htmlnano.ts';
import safePreset from '../../dist/presets/safe.mjs';
import maxPreset from '../../dist/presets/max.mjs';
import * as htmlnano from '../../dist/index.mjs';
import advanced from 'cssnano/presets/advanced';
import lite from 'cssnano/presets/lite';
import { minifyCssModule } from '../../src/_modules/minifyCss.ts';

describe('minifyCss', function () {
    this.timeout(3000);

    const options = {
        minifyCss: safePreset.minifyCss
    };
    const html = `<div><style>
        h1 {
            -moz-border-radius: 10px;
            border-radius: 10px;
            color: #ff0000;
            margin: 10px 10px 10px 10px;
        }
    </style></div>`;
    const svg = `<svg><style>
        <![CDATA[
            h1 {
                -moz-border-radius: 10px;
                border-radius: 10px;
                color: #ff0000;
                margin: 10px 10px 10px 10px;
            }
        ]]>
    </style></svg>`;

    it('should minify CSS inside <style>', () => {
        return init(
            html,
            '<div><style>h1{-moz-border-radius:10px;border-radius:10px;color:red;margin:10px}</style></div>',
            options
        );
    });

    it('should not minify CSS inside <style> + SRI', () => {
        const html = `<div><style integrity="example">
        h1 {
            margin: 10px 10px 10px 10px;
            color: #ff0000;
            -moz-border-radius: 10px;
            border-radius: 10px;
        }
    </style></div>`;
        return init(
            html,
            html,
            options
        );
    });

    it('should not minify style attributes when integrity is present', () => {
        const html = '<div integrity="example" style="color: #ff0000; margin: 10px 10px 10px 10px"></div>';
        return init(
            html,
            html,
            options
        );
    });

    it('should minify CSS inside style attribute', () => {
        return init(
            '<div style="color: #ff0000; margin: 10px 10px 10px 10px"></div>',
            '<div style="color:red;margin:10px"></div>',
            options
        );
    });

    it('should do nothing if style attribute is empty', () => {
        return init(
            '<div style=""></div>',
            '<div style=""></div>',
            options
        );
    });

    it('should preserve independent inline styles when batching the default preset', async () => {
        const styles = [
            'color: #ff0000; margin: 10px 10px 10px 10px',
            'color: #0000ff; margin: 20px 20px 20px 20px',
            'color: #ff0000; margin: 10px 10px 10px 10px',
            '/* empty */',
            'color: red; color: blue; color: red !important',
            'column-width: 10px; column-count: 2',
            'column-width: auto',
            '--color: #ff0000; color: var(--color)',
            '--gap: ; margin: var(--gap, 0px)',
            'background: url("data:image/svg+xml,<svg>{;}</svg>")',
            'width: calc(100% - 10px); transform: translate(0px, 0px)',
            '/*! keep */ font-weight: normal; padding: 0px 0px 0px 0px'
        ];
        const html = styles.map(style => `<div style='${style}'></div>`).join('');
        const sourceTree = htmlnano.parse(html);
        // An explicit per-plugin options object retains separate processing.
        await minifyCssModule({ options: {} }, createContext()).run!(sourceTree);

        await init(html, htmlnano.render(sourceTree), options);
    });

    it('should keep stylesheet and inline caches separate and preserve CDATA per node', () => {
        return init(
            '<style>a { color: #ff0000; }</style><svg><style><![CDATA[a { color: #ff0000; }]]></style></svg><div style="color: #ff0000;"></div><div style="color: #0000ff;"></div><div style="color: #ff0000;"></div>',
            '<style>a{color:red}</style><svg><style><![CDATA[a{color:red}]]></style></svg><div style="color:red"></div><div style="color:#00f"></div><div style="color:red"></div>',
            options
        );
    });

    it('should process nested inline rules separately', async () => {
        const html = '<div style="color: #ff0000; @media print { color: #0000ff; }"></div><div style="margin: 10px 10px 10px 10px"></div>';
        const sourceTree = htmlnano.parse(html);
        await minifyCssModule({ options: {} }, createContext()).run!(sourceTree);

        await init(html, htmlnano.render(sourceTree), options);
    });

    it('should preserve invalid inline CSS while minifying valid styles in a batch', () => {
        return init(
            '<div style="color: #ff0000"></div><div style="color: blue; /* unclosed"></div><div style="margin: 10px 10px 10px 10px"></div><div style="color: blue; /* unclosed"></div>',
            '<div style="color:red"></div><div style="color: blue; /* unclosed"></div><div style="margin:10px"></div><div style="color: blue; /* unclosed"></div>',
            options
        );
    });

    it('should preserve styles with empty border shorthands without affecting other styles', async () => {
        const invalid = '<style>a { border-width: ; }</style><style>b { BORDER-STYLE:; }</style><i style="border-color:;"></i>';
        const input = invalid + '<style>b { border-color: #ff0000; }</style><i style="color: #ff0000"></i>';
        const expected = invalid + '<style>b{border-color:red}</style><i style="color:red"></i>';
        await init(input, expected, options);

        const sourceTree = htmlnano.parse(input);
        await minifyCssModule(true, createContext()).run!(sourceTree);
        expect(htmlnano.render(sourceTree)).toBe(expected);
    });

    for (const css of [
        ':root { --post-list medium-homepage-titleFont: normal 18px sans-serif; }',
        'a { color: red;',
        'a { color: "unterminated; }',
        '/* unclosed'
    ]) {
        it(`should preserve unparseable stylesheet CSS: ${css}`, () => {
            return init(
                `<style>${css}</style><style>a { color: #ff0000; }</style>`,
                `<style>${css}</style><style>a{color:red}</style>`,
                options
            );
        });
    }

    for (const selector of ['.x / .y', '[style=width:100%]', 'html[lang=&quot;en&quot;]', '<!-- .x', '//.content', '.[grid-area:ffffcdgffifiefdf-fifiefdf]']) {
        it(`should continue minifying other styles alongside the malformed selector ${selector}`, async () => {
            const input = `<style>${selector}{color:red}</style><style>a { color: #ff0000; }</style>`;
            const result = await htmlnano.minify(input, { preset: {}, ...options, skipConfigLoading: true });

            expect(result).toBe(`<style>${selector}{color:red}</style><style>a{color:red}</style>`);
        });
    }

    it('should preserve duplicate styles and CDATA when a selector fails to parse', () => {
        const css = ' a:not( { color: #ff0000; } ';
        const invalid = `<style>${css}</style>`;
        const cdata = `<svg><style> \n<![CDATA[${css}]]> \n</style></svg>`;
        const prefix = invalid + cdata + invalid;
        return init(prefix + '<style>a { color: #ff0000; }</style>', prefix + '<style>a{color:red}</style>', options);
    });

    it('should preserve the original CDATA wrapper around invalid CSS', () => {
        const invalidStyle = '<svg><style> \n<![CDATA[a { color: red;]]> \n</style></svg>';
        return init(invalidStyle, invalidStyle, options);
    });

    it('should preserve invalid inline CSS when only one style needs processing', () => {
        const input = '<div style="color: blue; /* unclosed"></div>';
        return init(input, input, options);
    });

    it('should preserve invalid inline CSS with custom options', () => {
        return init(
            '<div style="color: #ff0000"></div><div style="color: blue; /* unclosed"></div>',
            '<div style="color:red"></div><div style="color: blue; /* unclosed"></div>',
            { minifyCss: { options: {} } }
        );
    });

    it('should propagate cssnano configuration errors', async () => {
        await expect(init('<style>a{color:red}</style>', '', {
            minifyCss: { preset: 'default' }
        })).rejects.toThrow(/preset/i);
    });

    for (const [name, preset] of [['safe', safePreset], ['max', maxPreset]] as const) {
        it(`should preserve the malformed website declaration with the ${name} preset`, async () => {
            // Reduced from genocidewatch.com's inline stylesheet.
            const invalidCss = ':root { --post-list medium-homepage-titleFont: normal 18px sans-serif; }';
            const input = `<style media=screen>${invalidCss}</style><style media=print>a { color: #ff0000; }</style><a>Content</a>`;
            const result = await htmlnano.minify(input, { preset, skipConfigLoading: true });

            expect(result).toContain(invalidCss);
            expect(result).toContain('a{color:red}');
            expect(result).toContain('Content');
        });
    }

    it('should recover the failed stylesheet in place with the max preset', async () => {
        const input = readFileSync(join(__dirname, '../fixtures/css-recovery/malformed-declaration.html'), 'utf8');
        const result = await htmlnano.minify(input, {
            preset: maxPreset,
            minifyCss: { recoverSyntaxErrors: true },
            skipConfigLoading: true
        });

        expect(result).toMatch(/id=before>[\s\S]*id=recover>[\s\S]*id=after>[\s\S]*<template shadowrootmode=open><style id=shadow-style>/);
        expect(result).toContain('--foreground: rgb(0, 128, 0);');
        expect(result).toContain('display: grid;');
        expect(result).not.toContain('--broken name:');
        expect(result).toContain('<style id=after>.probe{padding-left:20px}</style>');
        expect(result).toContain(':host{color:blue}.probe{padding:4px}');
    });

    for (const pruneFirst of [true, false]) {
        it(`should keep recovered CSS out of pruning when pruning runs ${pruneFirst ? 'first' : 'last'}`, () => {
            const minifyCss = { recoverSyntaxErrors: true };
            const removeUnusedCss = { tool: 'purgeCSS' } as const;
            const modules = pruneFirst ? { removeUnusedCss, minifyCss } : { minifyCss, removeUnusedCss };
            return init(
                '<style>.dynamic {color: green;--bad name: red;} p {color: blue}</style><style>.unused{color:red} p {padding:0px}</style><p>Text</p>',
                '<style>.dynamic {color: green;} p {color: blue}</style><style>p{padding:0}</style><p>Text</p>',
                modules
            );
        });
    }

    it('should recover duplicate styles in their own scope and retain CDATA and custom options', () => {
        const invalid = '.probe {color:#ff0000;--bad name: red;}';
        const recovered = '.probe {color:#ff0000;}';
        return init(
            `<style>${invalid}</style><template><style>${invalid}</style></template><svg><style><![CDATA[${invalid}]]></style></svg><p style="color: #ff0000"></p>`,
            `<style>${recovered}</style><template><style>${recovered}</style></template><svg><style><![CDATA[${recovered}]]></style></svg><p style="color:#ff0000"></p>`,
            { minifyCss: { recoverSyntaxErrors: true, disable: ['colormin'] } }
        );
    });

    it('should retain malformed inline CSS and styles outside the supported declaration shape', async () => {
        const input = [
            '<style>p{--bad name: red;} a{color:red;</style>',
            '<style>p{--bad name: red; content:"{ --name word: red;";}</style>',
            '<style>@font-face{--bad name: red; font-family: demo;}</style>',
            '<style>p{--bad name: var(--red);}</style>',
            '<style>p{color:red;</style>',
            '<p style="--bad name: red; color: blue"></p>'
        ].join('');
        const minifyCss = { recoverSyntaxErrors: true };
        await init(input, input, { minifyCss });

        const sourceTree = htmlnano.parse(input);
        await minifyCssModule(minifyCss, createContext()).run!(sourceTree);
        expect(htmlnano.render(sourceTree)).toBe(input);
    });

    it('should retain the original if raw style closing text would be serialized', async () => {
        const sourceTree = htmlnano.parse('<style></style>');
        const style = sourceTree[0];
        if (style.type !== 'element') throw new TypeError('Expected a style node');
        const css = 'p{--bad name: red;content:"</sTyLe >"}';
        style.children = [{ type: 'text', value: css }];

        await minifyCssModule({ recoverSyntaxErrors: true }, createContext()).run!(sourceTree);

        expect(style.children).toEqual([{ type: 'text', value: css }]);
    });

    for (const [description, input] of [
        ['no CSS', '<p>Hello</p>'],
        ['empty CSS', '<style> </style><div style=" "></div>'],
        ['skipped CSS', '<style amp-boilerplate="">body{color:red}</style><div integrity="x" style="color:red"></div>'],
        ['only malformed CSS', '<style>a { color: red;</style><div style="/* unclosed"></div>']
    ]) {
        it(`should skip processor initialization for ${description}`, () => {
            // Loading this file would fail if either processor were initialized.
            return init(input, input, { minifyCss: { configFile: 'missing-cssnano.config.js' } });
        });
    }

    it('should process each distinct input once per style context', async () => {
        const comments: string[] = [];
        function remove(comment: string) {
            comments.push(comment);
            return true;
        }

        // The wrapped attribute and stylesheet have identical CSS but separate caches.
        const pair = '<style>a{/*shared*/color:red}</style><div style="/*shared*/color:red"></div>';
        const minified = '<style>a{color:red}</style><div style="color:red"></div>';
        await init(
            pair.repeat(2) + '<div style="/*other*/color:blue"></div>',
            minified.repeat(2) + '<div style="color:blue"></div>',
            { minifyCss: { options: { discardComments: { remove } } } }
        );
        expect(comments.sort()).toEqual(['other', 'shared', 'shared']);
    });

    for (const error of [new Error('Unexpected "/" found.'), new CssSyntaxError('Callback failed')]) {
        it(`should propagate ${error.name} from a cssnano callback even with recovery enabled`, async () => {
            function remove(): never {
                throw error;
            }

            await expect(init('<style>a{/*comment*/color:red}</style>', '', {
                minifyCss: { recoverSyntaxErrors: true, options: { discardComments: { remove } } }
            })).rejects.toBe(error);
        });
    }

    it('should pass an explicit configFile through without adding inline options', async () => {
        await expect(init('<div style="color:red"></div>', '', {
            minifyCss: { configFile: 'missing-cssnano.config.js' }
        })).rejects.toThrow(/missing-cssnano.config.js/);
    });

    it('should pass options to cssnano', () => {
        return init(
            html,
            '<div><style>h1{-moz-border-radius:10px;border-radius:10px;color:#ff0000;margin:10px}</style></div>',
            {
                minifyCss: {
                    disable: ['colormin']
                }
            }
        );
    });

    it('should pass options to cssnano for style attributes', () => {
        return init(
            '<div style="color: #ff0000; margin: 10px 10px 10px 10px"></div>',
            '<div style="color:#ff0000;margin:10px"></div>',
            {
                minifyCss: {
                    disable: ['colormin']
                }
            }
        );
    });

    it('should preserve inline identifiers and z-index with the advanced preset', async () => {
        const config = { preset: advanced, disable: ['colormin'] } as const;
        await init(
            '<style>a { z-index: 9999; }</style><div style="z-index: 9999; animation-name: slide; color: #ff0000"></div>',
            '<style>a{z-index:1}</style><div style="z-index:9999;animation-name:slide;color:#ff0000"></div>',
            { minifyCss: config }
        );
        expect(config.disable).toEqual(['colormin']);
    });

    for (const [plugin, input, excluded, enabled, settings] of [
        ['minifySelectors', '& > *.x {color: red}', '& > *.x{color:red}', '&>.x{color:red}', {}],
        ['uniqueSelectors', '& .x,& .x {color:red}', '& .x,& .x{color:red}', '& .x{color:red}', {}],
        ['minifyParams', '@media all and (min-width: 0px) {color:red}', '@media all and (min-width: 0px){color:red}', '@media(min-width:0px){color:red}', {}],
        ['normalizeUnicode', 'unicode-range: U+0000-00FF', 'unicode-range:U+0000-00FF', 'unicode-range:u+??', {}],
        ['merge', '& .x {color:red} & .y {color:red}', '& .x{color:red}& .y{color:red}', '& .x,& .y{color:red}', { rules: true }]
    ] as const) {
        it(`should exclude inline ${plugin} unless explicitly configured`, async () => {
            const html = `<div style="${input}"></div>`;
            await init(html, `<div style="${excluded.replace(/&/g, '&amp;')}"></div>`, options);
            await init(html, `<div style="${enabled.replace(/&/g, '&amp;')}"></div>`, {
                minifyCss: { options: { [plugin]: settings } }
            });
        });
    }

    it('should reuse frozen options without leaking inline exclusions into stylesheets', async () => {
        const config = Object.freeze({
            preset: advanced,
            disable: Object.freeze(['colormin'] as const),
            options: Object.freeze({ merge: Object.freeze({ rules: true }) })
        });
        await init('<div style="z-index: 9999"></div>', '<div style="z-index:9999"></div>', { minifyCss: config });
        await init('<style>a { z-index: 9999; color: #ff0000 }</style>', '<style>a{z-index:1;color:#ff0000}</style>', { minifyCss: config });
    });

    it('should honor explicit inline overrides', () => {
        return init(
            '<div style="z-index: 9999; margin: 0px 0px 0px 0px"></div>',
            '<div style="z-index:1;margin:0 0 0 0"></div>',
            { minifyCss: { preset: advanced, disable: ['merge'], options: { zindex: {} } } }
        );
    });

    it('should apply the lite preset to stylesheets and attributes', () => {
        return init(
            '<style>a { color: #ff0000; }</style><div style="color: #ff0000;"></div>',
            '<style>a{color:#ff0000}</style><div style="color:#ff0000"></div>',
            { minifyCss: { preset: lite } }
        );
    });

    it('should skip empty inline and style-node content in source module execution', async () => {
        const html = '<style>   </style><div style=""></div><div integrity="example" style="color: #ff0000"></div>';
        const sourceTree = htmlnano.parse(html);

        await minifyCssModule({}, createContext()).run!(sourceTree);

        expect(htmlnano.render(sourceTree)).toBe(html);
    });

    it('should process style nodes and style attributes in source module execution', async () => {
        const html = '<style>h1 { color: #ff0000; margin: 10px 10px 10px 10px; }</style><div style="color: #ff0000; margin: 10px 10px 10px 10px"></div><div style="color: #ff0000; margin: 10px 10px 10px 10px"></div><div style="color: #0000ff"></div>';
        const sourceTree = htmlnano.parse(html);

        await minifyCssModule({}, createContext()).run!(sourceTree);

        expect(htmlnano.render(sourceTree)).toBe('<style>h1{color:red;margin:10px}</style><div style="color:red;margin:10px"></div><div style="color:red;margin:10px"></div><div style="color:#00f"></div>');
    });

    it('should not minify CSS inside HTML comments', () => {
        return init(
            '<div><!-- <style>h1 { color: red; }</style> --></div>',
            '<div><!-- <style>h1 { color: red; }</style> --></div>',
            options
        );
    });

    it('should ignore AMP boilerplate', () => {
        const amphtml = '<style amp-boilerplate="">\nh1{color:red}</style>';
        return init(
            amphtml,
            amphtml,
            options
        );
    });

    it('should skip non-css <style> types', () => {
        const html = '<style type="text/less">h1 { color: #ff0000; margin: 10px 10px 10px 10px; }</style>';
        return init(
            html,
            html,
            options
        );
    });

    it('should minify <style> with text/css type', () => {
        return init(
            '<style type="text/css; charset=utf-8">h1 { color: #ff0000; margin: 10px 10px 10px 10px; }</style>',
            '<style type="text/css; charset=utf-8">h1{color:red;margin:10px}</style>',
            options
        );
    });

    it('should keep CSS inside SVG wrapped in CDATA', () => {
        return init(
            svg,
            '<svg><style><![CDATA[h1{-moz-border-radius:10px;border-radius:10px;color:red;margin:10px}]]></style></svg>',
            options
        );
    });
});
