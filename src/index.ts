import { createTree } from './tree.js';
import { render } from './render.js';
import { parser } from './parser.js';
import { cosmiconfigSync } from 'cosmiconfig';
import { hasOwn } from './helpers.js';
import safePreset from './presets/safe.js';
import ampSafePreset from './presets/ampSafe.js';
import maxPreset from './presets/max.js';
import type { HtmlnanoModule, HtmlnanoModuleAttrsHandler, HtmlnanoModuleContentHandler, HtmlnanoModuleNodeHandler, HtmlnanoOptions, HtmlnanoOptionsConfigFile, HtmlnanoPredefinedPresets, HtmlnanoPreset, ProcessOptions, HtmlInput, HtmlTree } from './types';
import { serializedContentNodes } from './_modules/helpers/serializedContent.js';
import { selfCloseForeignElements } from './_modules/helpers/selfCloseForeignElements.js';
import * as modules from './_modules/index.js';

export { defaultRules as defaultTemplateRules } from './_modules/minifyHtmlTemplate.js';
export type * from './types';
export { parser, render };
export type { ParserOptions } from './parser.js';
export type { RenderOptions } from './render.js';

/**
 * Maps each module name to its own option type, derived from HtmlnanoOptions.
 * Used to type the per-module options passed to module hooks, so consumers of
 * HtmlnanoOptions keep full IntelliSense for each module's options.
 */
type ModuleOptions = {
    [Key in keyof HtmlnanoOptions]-?: NonNullable<HtmlnanoOptions[Key]>;
};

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
            const { preset: presetName } = rc.config as HtmlnanoOptionsConfigFile;
            if (presetName) {
                if (!preset && hasOwn(presets, presetName)) {
                    preset = presets[presetName];
                }

                delete (rc.config as HtmlnanoOptionsConfigFile).preset;
            }

            restConfig = { ...(rc.config as Partial<HtmlnanoOptions>), ...restConfig };
        }
    }

    return [
        restConfig || {},
        preset || safePreset
    ];
}

/**
 * Modules that must see the final tree, after every other module (including the
 * `onAttrs`/`onContent`/`onNode` walk) is done with it.
 *
 * `removeOptionalTags` decides what may be dropped from the markup based on the
 * exact shape of the tree, so it has to look at the tree nobody will touch
 * anymore. Running it earlier both misses omissions that only became possible
 * later (e.g. `removeXmlLeftovers` stripping the last attribute off `<html>`)
 * and hides elements from later modules (e.g. `removeUnusedCss` would drop a
 * `body { … }` rule after `<body>` had already been omitted).
 *
 * `removeAttributeQuotes` escapes delimiters in the final attribute values.
 * Running it earlier would miss quotes introduced by other minifiers.
 */
const finalPassModules = new Set<string>(['removeAttributeQuotes', 'removeOptionalTags']);

const optionalDependencies = {
    minifyCss: ['cssnano', 'postcss'],
    minifyJs: ['terser'],
    minifyUrls: ['relateurl', 'srcset', 'terser'],
    minifySvg: ['svgo']
} satisfies Partial<Record<keyof HtmlnanoOptions, string[]>>;

/** Create a reusable pipeline for existing HTML trees. */
export function createMinifier(optionsRun: HtmlnanoOptions = {}, presetRun?: HtmlnanoPreset) {
    const [configuredOptions, preset] = loadConfig(optionsRun, presetRun);

    return async function minifier(tree: HtmlTree): Promise<HtmlTree> {
        const nodeHandlers: HtmlnanoModuleNodeHandler[] = [];
        const attrsHandlers: HtmlnanoModuleAttrsHandler[] = [];
        const contentsHandlers: HtmlnanoModuleContentHandler[] = [];
        const finalPasses: Array<(tree: HtmlTree) => Promise<HtmlTree>> = [];

        // Each invocation needs its own identity for state shared by module hooks.
        const options = { ...preset, ...configuredOptions };
        let promise = Promise.resolve(tree);

        for (const [moduleName, moduleOptions] of Object.entries(options)) {
            if (moduleName === 'skipInternalWarnings') {
                continue;
            }
            if (!moduleOptions) {
                // The module is disabled
                continue;
            }

            if (!hasOwn(modules, moduleName)) {
                throw new Error('Module "' + moduleName + '" is not defined');
            }

            const mod: HtmlnanoModule = modules[moduleName as keyof typeof modules];

            // `moduleName` is a validated module key (see the `modules` check
            // above), so the corresponding option value is typed by HtmlnanoOptions.
            const typedModuleOptions = moduleOptions as ModuleOptions[keyof typeof modules];

            if (mod.onAttrs) {
                attrsHandlers.push(mod.onAttrs(options, typedModuleOptions));
            }
            if (mod.onContent) {
                contentsHandlers.push(mod.onContent(options, typedModuleOptions));
            }
            if (mod.onNode) {
                nodeHandlers.push(mod.onNode(options, typedModuleOptions));
            }
            const { onTree } = mod;
            if (onTree) {
                const runModule = async (tree: HtmlTree) => onTree(tree, options, typedModuleOptions);

                if (finalPassModules.has(moduleName)) {
                    finalPasses.push(runModule);
                } else {
                    promise = promise.then(runModule);
                }
            }
        }

        const runFinalPasses = async (tree: HtmlTree) => {
            for (const runModule of finalPasses) {
                tree = await runModule(tree);
            }
            if (options.removeOptionalTags) await selfCloseForeignElements(tree);
            return tree;
        };

        if (attrsHandlers.length + contentsHandlers.length + nodeHandlers.length === 0) {
            return promise.then(runFinalPasses);
        }

        return promise.then((tree) => {
            tree.walk((node) => {
                if (node.type === 'element') {
                    if (node.attrs) {
                        // Convert all attrs' key to lower case
                        let newAttrsObj: Record<string, string | boolean | void> = {};
                        Object.entries(node.attrs).forEach(([attrName, attrValue]) => {
                            newAttrsObj[attrName.toLowerCase()] = attrValue;
                        });

                        for (const handler of attrsHandlers) {
                            newAttrsObj = handler(newAttrsObj, node);
                        }

                        node.attrs = newAttrsObj;
                    }

                    if (node.content?.length && !serializedContentNodes.has(node)) {
                        for (const handler of contentsHandlers) {
                            const result = handler(node.content, node);
                            node.content = Array.isArray(result) ? result : [result];
                        }
                    }
                }

                for (const handler of nodeHandlers) {
                    node = handler(node);
                }

                return node;
            });

            return tree;
        }).then(runFinalPasses);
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

export async function process(
    html: HtmlInput,
    options?: HtmlnanoOptions,
    preset?: HtmlnanoPreset,
    processOptions: ProcessOptions = {}
) {
    const minify = createMinifier(options, preset);
    const tree = await minify(createTree(html, processOptions));
    return {
        tree,
        messages: tree.messages,
        get html() {
            return render(tree, tree.options);
        }
    };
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
