import { createContext } from './context.js';
import { walkElements } from './tree.js';
import { render } from './render.js';
import { parser } from './parser.js';
import { cosmiconfigSync } from 'cosmiconfig';
import { hasOwn } from './helpers.js';
import safePreset from './presets/safe.js';
import ampSafePreset from './presets/ampSafe.js';
import maxPreset from './presets/max.js';
import type { HtmlnanoModule, ModuleInstance, HtmlnanoOptions, HtmlnanoOptionsConfigFile, HtmlnanoPredefinedPresets, HtmlnanoPreset, ProcessingContext, ProcessOptions, HtmlInput, HtmlTree } from './types';
import { selfCloseForeignElements } from './_modules/helpers/selfCloseForeignElements.js';
import * as modules from './_modules/index.js';

export { defaultRules as defaultTemplateRules } from './_modules/minifyHtmlTemplate.js';
export type * from './types';
export { parser, render };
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

type ModuleName = keyof typeof modules;
type ModuleRegistry = {
    [K in ModuleName]: HtmlnanoModule<NonNullable<HtmlnanoOptions[K]>>;
};

// The order here governs both tree passes and the subsequent shared walk.
// Attribute visitors precede character references and JSON script content.
const transformOrder = [
    'normalizeAttributeValues', 'removeEmptyAttributes', 'collapseAttributeWhitespace',
    'removeRedundantAttributes', 'removeXmlLeftovers', 'collapseBooleanAttributes',
    'deduplicateAttributeValues', 'minifyAttributes', 'minifyUrls', 'sortAttributes',
    'sortAttributesWithLists', 'collapseWhitespace', 'minifyCharacterReferences',
    'removeComments', 'removeEmptyElements', 'minifyConditionalComments', 'normalizeDoctype',
    'mergeStyles', 'mergeScripts', 'minifyCss', 'minifyHtmlTemplate', 'minifyJs',
    'minifyJson', 'minifySvg', 'removeUnusedCss', 'custom'
] as const satisfies readonly ModuleName[];

const finalizationOrder = ['removeOptionalTags', 'removeAttributeQuotes'] as const satisfies readonly ModuleName[];

function createModule<K extends ModuleName>(name: K, context: ProcessingContext): ModuleInstance | undefined {
    const settings = context.options[name];
    const registry: ModuleRegistry = modules;
    return settings ? registry[name](settings, context) : undefined;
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

    return async function run(input: HtmlInput, settings: ProcessOptions = {}) {
        const context = createContext({ ...preset, ...configuredOptions }, settings);
        const tree = typeof input === 'string' ? parser(input, context.parserOptions) : input;
        const result = await minifyTree(tree, context);
        return {
            tree: result,
            get html() {
                return render(result, context.renderOptions);
            }
        };
    };
}

async function minifyTree(tree: HtmlTree, context: ProcessingContext): Promise<HtmlTree> {
    const { options } = context;
    for (const [name, value] of Object.entries(options)) {
        if (value && name !== 'skipInternalWarnings' && !hasOwn(modules, name)) {
            throw new Error('Module "' + name + '" is not defined');
        }
    }

    const visitors: NonNullable<ModuleInstance['visit']>[] = [];
    for (const name of transformOrder) {
        const instance = createModule(name, context);
        if (instance?.run) tree = await instance.run(tree) ?? tree;
        if (instance?.visit) visitors.push(instance.visit);
    }

    if (visitors.length) {
        walkElements(tree, (element) => {
            // Avoid rebuilding the common case of already lowercase attributes.
            const { attrs } = element;
            if (Object.keys(attrs).some(name => name !== name.toLowerCase())) {
                element.attrs = Object.fromEntries(Object.entries(attrs).map(([name, value]) => [name.toLowerCase(), value]));
            }
            for (const visit of visitors) visit(element);
        });
    }

    // CSS analysis and custom replacements must see explicit tags. Decide
    // omissions on the final structure and escape final values before rendering.
    for (const name of finalizationOrder) {
        const instance = createModule(name, context);
        if (instance?.run) tree = await instance.run(tree) ?? tree;
    }
    if (options.removeOptionalTags) await selfCloseForeignElements(tree, context);
    return tree;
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
