import { createContext } from './context.js';
import { enabledModules, requiredDependencies } from './_modules/index.js';
import { runTree } from './pipeline.js';
import { render } from './render.js';
import { parse, prepareTree } from './parser.js';
import { cosmiconfigSync } from 'cosmiconfig';
import { hasOwn } from './helpers.js';
import safePreset from './presets/safe.js';
import ampSafePreset from './presets/ampSafe.js';
import maxPreset from './presets/max.js';
import type { HtmlnanoOptions, HtmlnanoOptionsConfigFile, HtmlnanoPredefinedPresets, HtmlnanoPreset, HtmlTree } from './types.js';

export { defaultRules as defaultTemplateRules } from './_modules/minifyHtmlTemplate.js';
export type * from './types.js';
export { parse, render };
export { decodeAttribute, encodeAttribute } from './entities.js';
export { walk, walkElements } from './tree.js';
export type { ParserOptions } from './parser.js';
export type { RenderOptions } from './render.js';

export const presets: HtmlnanoPredefinedPresets = {
    safe: safePreset,
    ampSafe: ampSafePreset,
    max: maxPreset
};

export function loadConfig(options?: HtmlnanoOptions): [HtmlnanoPreset, HtmlnanoPreset] {
    const { skipConfigLoading, configPath, preset, ...overrides } = { ...options };
    if (!skipConfigLoading) {
        const explorer = cosmiconfigSync('htmlnano');
        const rc = configPath ? explorer.load(configPath) : explorer.search();
        if (rc?.config) {
            const { preset: name, ...config } = { ...rc.config as HtmlnanoOptionsConfigFile };
            const filePreset = name && hasOwn(presets, name) ? presets[name] : safePreset;
            return [{ ...config, ...overrides }, preset ?? filePreset];
        }
    }
    return [overrides, preset ?? safePreset];
}

function resolveConfig(config?: HtmlnanoOptions) {
    const [configured, defaults] = loadConfig(config);
    const { processOptions, ...options } = { ...defaults, ...configured };
    return { options, processOptions, enabled: enabledModules(options) };
}

export function getRequiredOptionalDependencies(config?: HtmlnanoOptions): string[] {
    const { options, enabled } = resolveConfig(config);
    return requiredDependencies(options, enabled);
}

/** Parse, minify and serialize once with the final render settings. */
export async function minify(html: string, config?: HtmlnanoOptions): Promise<string> {
    if (typeof html !== 'string') throw new TypeError('minify expects an HTML string');
    const { options, processOptions, enabled } = resolveConfig(config);
    const context = createContext(options, processOptions);
    const tree = parse(html, context.parserOptions);
    return render(await runTree(tree, context, enabled), context.renderOptions);
}

/** Mutate and return the supplied array, even when a custom module replaces the root. */
export async function minifyTree(tree: HtmlTree, config?: HtmlnanoOptions): Promise<HtmlTree> {
    if (!Array.isArray(tree)) throw new TypeError('minifyTree expects an array of nodes');
    const { options, processOptions, enabled } = resolveConfig(config);
    const context = createContext(options, processOptions);
    const result = await runTree(prepareTree(tree, context.parserOptions), context, enabled);
    if (result !== tree) {
        tree.length = 0;
        for (const node of result) tree.push(node);
    }
    return tree;
}

// https://github.com/webpack-contrib/html-minimizer-webpack-plugin/blob/faca00f2219514bc671c5942685721f0b5dbaa70/src/utils.js#L74
export async function htmlMinimizerWebpackPluginMinify(
    input: { [file: string]: string },
    minimizerOptions?: HtmlnanoOptions
) {
    const [[, code]] = Object.entries(input);
    return { code: await minify(code, minimizerOptions) };
}
