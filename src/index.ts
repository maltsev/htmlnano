import { createContext } from './context.js';
import { processInput } from './pipeline.js';
import { render } from './render.js';
import { parser } from './parser.js';
import { cosmiconfigSync } from 'cosmiconfig';
import { hasOwn } from './helpers.js';
import safePreset from './presets/safe.js';
import ampSafePreset from './presets/ampSafe.js';
import maxPreset from './presets/max.js';
import type { HtmlnanoOptions, HtmlnanoOptionsConfigFile, HtmlnanoPredefinedPresets, HtmlnanoPreset, ProcessOptions, HtmlInput, HtmlTree } from './types';

export { defaultRules as defaultTemplateRules } from './_modules/minifyHtmlTemplate.js';
export type * from './types';
export { parser, render };
export { decodeAttribute, encodeAttribute } from './entities.js';
export { walk, walkElements } from './tree.js';
export type { ParserOptions } from './parser.js';
export type { RenderOptions } from './render.js';

export const presets: HtmlnanoPredefinedPresets = {
    safe: safePreset,
    ampSafe: ampSafePreset,
    max: maxPreset
};

export function loadConfig(
    options?: HtmlnanoOptions,
    preset?: HtmlnanoPreset
): [Partial<HtmlnanoOptions>, HtmlnanoPreset] {
    const { skipConfigLoading = false, configPath, ...rest } = options || {};
    let restConfig: Partial<HtmlnanoOptions> = rest;

    if (!skipConfigLoading) {
        const explorer = cosmiconfigSync('htmlnano');
        const rc = configPath ? explorer.load(configPath) : explorer.search();
        if (rc) {
            const { preset: presetName, ...config } = rc.config as HtmlnanoOptionsConfigFile;
            if (presetName && !preset && hasOwn(presets, presetName)) {
                preset = presets[presetName];
            }
            restConfig = { ...config, ...restConfig };
        }
    }

    return [
        restConfig || {},
        preset || safePreset
    ];
}

const optionalDependencies = {
    minifyCss: ['cssnano', 'postcss'],
    minifyJs: ['terser'],
    minifyUrls: ['relateurl', 'srcset', 'terser'],
    minifySvg: ['svgo']
} satisfies Partial<Record<keyof HtmlnanoOptions, string[]>>;

/** Minify an existing tree in place, including its nested nodes and arrays. */
export function createMinifier(options?: HtmlnanoOptions, preset?: HtmlnanoPreset) {
    const run = createProcessor(options, preset);
    return async function minifier(tree: HtmlTree, settings?: ProcessOptions): Promise<HtmlTree> {
        return (await run(tree, settings)).tree;
    };
}

function createProcessor(optionsRun?: HtmlnanoOptions, presetRun?: HtmlnanoPreset) {
    const [configuredOptions, preset] = loadConfig(optionsRun, presetRun);

    const options = { ...preset, ...configuredOptions };
    return function run(input: HtmlInput, settings: ProcessOptions = {}) {
        return processInput(input, createContext(options, settings));
    };
}

export function getRequiredOptionalDependencies(optionsRun: HtmlnanoOptions, presetRun: HtmlnanoPreset) {
    const [options] = loadConfig(optionsRun, presetRun);

    const dependencies = Object.keys(options).flatMap((moduleName) => {
        if (hasOwn(optionalDependencies, moduleName)) {
            return optionalDependencies[moduleName as keyof typeof optionalDependencies];
        }

        return [];
    });

    return [...new Set(dependencies)];
}

/** Parse a string or minify a supplied array and its descendants in place. */
export async function process(
    html: HtmlInput,
    options?: HtmlnanoOptions,
    preset?: HtmlnanoPreset,
    processOptions: ProcessOptions = {}
) {
    return createProcessor(options, preset)(html, processOptions);
}

// https://github.com/webpack-contrib/html-minimizer-webpack-plugin/blob/faca00f2219514bc671c5942685721f0b5dbaa70/src/utils.js#L74
export function htmlMinimizerWebpackPluginMinify(
    input: { [file: string]: string },
    minimizerOptions?: HtmlnanoOptions
) {
    const [[, code]] = Object.entries(input);
    return process(code, minimizerOptions, presets.safe)
        .then((result) => {
            return {
                code: result.html
            };
        });
}
