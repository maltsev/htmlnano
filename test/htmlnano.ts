import { expect } from 'expect';
import { loadConfig } from '../dist/index.mjs';
import * as htmlnano from '../dist/index.mjs';
import safePreset from '../dist/presets/safe.mjs';
import ampSafePreset from '../dist/presets/ampSafe.mjs';
import maxPreset from '../dist/presets/max.mjs';
import type { HtmlnanoOptions, ProcessOptions } from '../src/types.js';

describe('[htmlnano]', () => {
    it('should do nothing if all modules are disabled', () => {
        return init(
            ' <div>      <!-- t --> </div> ',
            ' <div>      <!-- t --> </div> '
        );
    });

    it('should throw an error if the module is not defined', () => {
        return init(
            '<div></div>',
            '<b></b>',
            // @ts-expect-error invalid type
            { notDefinedModule: true }
        ).catch((error: unknown) => {
            expect((error as Error).message).toBe('Module "notDefinedModule" is not defined');
        });
    });

    // `key in object` walks the prototype chain, so these option names used to
    // pass the "is this a known module" check and crash inside the module loader.
    for (const prototypeKey of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf']) {
        it(`should throw an error if the module name is the inherited property "${prototypeKey}"`, () => {
            // A `{ __proto__: true }` literal would set the prototype instead of
            // creating an own property, hence the computed key.
            const options = { [prototypeKey]: true } as HtmlnanoOptions;

            return expect(init('<div></div>', '<div></div>', options))
                .rejects.toThrow(`Module "${prototypeKey}" is not defined`);
        });
    }

    it('reports preset dependencies and respects explicit overrides', () => {
        const dependencies = htmlnano.getRequiredOptionalDependencies;
        const options = { skipConfigLoading: true };
        expect(dependencies(options)).toEqual(['cssnano', 'postcss', 'terser', 'svgo']);
        expect(dependencies({ ...options, preset: ampSafePreset })).toEqual(['cssnano', 'postcss', 'svgo']);
        expect(dependencies({ ...options, preset: maxPreset })).toEqual(['cssnano', 'postcss', 'terser', 'svgo', 'purgecss']);
        expect(dependencies({ preset: maxPreset, ...options, minifyCss: false, minifyJs: false, minifySvg: false, removeUnusedCss: false })).toEqual([]);
        expect(dependencies({ preset: {}, ...options, minifyUrls: 'https://example.org', minifyJs: {} })).toEqual(['relateurl', 'srcset', 'terser']);
        expect(dependencies({ preset: {}, ...options, removeUnusedCss: true })).toEqual(['purgecss']);
        expect(dependencies({ preset: { removeUnusedCss: true }, ...options, removeUnusedCss: { tool: 'uncss' } })).toEqual(['uncss']);
    });

    it('uses only an own CSS backend setting and rejects unknown tools', async () => {
        const removeUnusedCss = Object.create({ tool: 'uncss' }) as HtmlnanoOptions['removeUnusedCss'];
        expect(htmlnano.getRequiredOptionalDependencies({ preset: {}, removeUnusedCss })).toEqual(['purgecss']);
        const invalid = { removeUnusedCss: { tool: 'other' } } as unknown as HtmlnanoOptions;
        expect(() => htmlnano.getRequiredOptionalDependencies({ ...invalid, preset: {} })).toThrow('Unknown removeUnusedCss tool');
        await expect(htmlnano.minify('', { ...invalid, preset: {} })).rejects.toThrow('Unknown removeUnusedCss tool');
    });

    it('ignores inherited settings and rejects unknown own keys even when disabled', async () => {
        const options = Object.create({ minifyJs: true, unknown: true, configPath: 'missing.json' }) as HtmlnanoOptions;
        options.preset = {};
        expect(htmlnano.getRequiredOptionalDependencies(options)).toEqual([]);
        await init('<script>var a = 1;</script>', '<script>var a = 1;</script>', options);
        for (const name of ['unknown', '__proto__', 'constructor', 'toString']) {
            const invalid = { [name]: false };
            expect(() => htmlnano.getRequiredOptionalDependencies({ ...invalid, preset: {} })).toThrow(`Module "${name}" is not defined`);
            await expect(htmlnano.minify('', { ...invalid, preset: {} })).rejects.toThrow(`Module "${name}" is not defined`);
        }
    });

    it('applies file settings over presets and direct settings over files on every load', async () => {
        const options = Object.freeze({ configPath: './test/fixtures/config.cjs', minifyCss: false });
        const input = '<script>var a = 1;</script>';
        for (let i = 0; i < 2; i++) {
            expect(loadConfig(options)).toEqual([{ minifyCss: false, minifySvg: false }, ampSafePreset]);
            expect(htmlnano.getRequiredOptionalDependencies(options)).toEqual([]);
            expect(htmlnano.getRequiredOptionalDependencies({ ...options, preset: safePreset })).toEqual(['terser']);
            expect(await htmlnano.minify(input, options)).toBe(input);
            expect(await htmlnano.htmlMinimizerWebpackPluginMinify({ 'index.html': input }, options)).toEqual({ code: input });
            expect(await htmlnano.minify(input, { ...options, preset: safePreset })).toBe('<script>var a=1;</script>');
        }
    });

    it('htmlMinimizerWebpackPluginMinify', () => {
        return htmlnano.htmlMinimizerWebpackPluginMinify({
            'index.html': '<div></div>'
        }, {})
            .then(result => expect(result).toStrictEqual({
                code: '<div></div>'
            }));
    });

    it('should not treat skipConfigLoading as a module name', () => {
        return init('<div></div>', '<div></div>', { skipConfigLoading: true });
    });

    it('should not treat configFile as a module name', () => {
        return init('<div></div>', '<div></div>', { skipConfigLoading: true, configPath: './test/testrc.json' });
    });
});

describe('loadConfig()', () => {
    it('should return empty options and safe preset if nothing set', () => {
        expect(loadConfig()).toEqual([
            {},
            safePreset
        ]);
    });

    it('should not override the run options or preset', () => {
        expect(loadConfig({ preset: ampSafePreset, foo: 'bar', configPath: './test/testrc.json' })).toEqual([
            { foo: 'bar' },
            ampSafePreset
        ]);
    });

    it('should load options and preset from RC files', () => {
        expect(loadConfig({ configPath: './test/testrc.json' })).toEqual([
            { foo: 'baz' },
            maxPreset
        ]);
    });

    it('should not load options and preset from RC files if skipConfigLoading is true', () => {
        const options = { skipConfigLoading: true, configPath: './test/testrc.json' };
        const loaded = loadConfig(options);

        expect(loaded).toEqual([{}, safePreset]);
        expect(options).toEqual({ skipConfigLoading: true, configPath: './test/testrc.json' });
    });
});

export function init(
    html: string,
    minifiedHtml: string,
    options?: HtmlnanoOptions,
    processOptions?: ProcessOptions
): Promise<void> {
    return htmlnano.minify(html, { ...options, preset: {}, processOptions }).then((result) => {
        expect(result).toBe(minifiedHtml);
    });
}

export async function initIdempotent(
    html: string,
    minifiedHtml: string,
    options?: HtmlnanoOptions,
    processOptions?: ProcessOptions
): Promise<void> {
    const process = (source: string) => htmlnano.minify(source, { ...options, preset: {}, processOptions });

    const first = await process(html);
    expect(first).toBe(minifiedHtml);
    expect(await process(first)).toBe(first);
}
