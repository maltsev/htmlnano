import posthtml from 'posthtml';
import { render } from './render.js';
import type { RenderOptions } from './render.js';
import { parser } from 'posthtml-parser';
import type { Options as ParserOptions } from 'posthtml-parser';
import { cosmiconfigSync } from 'cosmiconfig';
import { hasOwn } from './helpers.js';
import safePreset from './presets/safe.js';
import ampSafePreset from './presets/ampSafe.js';
import maxPreset from './presets/max.js';
import type { HtmlnanoModule, HtmlnanoModuleAttrsHandler, HtmlnanoModuleContentHandler, HtmlnanoModuleNodeHandler, HtmlnanoOptions, HtmlnanoOptionsConfigFile, HtmlnanoPredefinedPresets, HtmlnanoPreset, PostHTMLTreeLike } from './types';
import type PostHTML from 'posthtml';
import { serializedContentNodes } from './_modules/helpers/serializedContent.js';
import { selfCloseForeignElements } from './_modules/helpers/selfCloseForeignElements.js';

export type * from './types';
export { parser, render };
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

/**
 * And the old mixing named export and default export again.
 *
 * TL; DR: our bundler has bundled our mixed default/named export module into a "exports" object,
 * and when dynamically importing a CommonJS module using "import" instead of "require", Node.js wraps
 * another layer of default around the "exports" object.
 *
 * The longer version:
 *
 * The bundler we are using outputs:
 *
 * ESM: export { [named], xxx as default }
 * CJS: exports.default = xxx; exports.[named] = ...; exports.__esModule = true;
 *
 * With ESM, the Module object looks like this:
 *
 * ```js
 * Module {
 *   default: xxx,
 *   [named]: ...,
 * }
 * ```
 *
 * With CJS, Node.js handles dynamic import differently. Node.js doesn't respect `__esModule`,
 * and will wrongly treat a CommonJS module as ESM, i.e. assign the "exports" object on its
 * own "default" on the "Module" object.
 *
 * Now we have:
 *
 * ```js
 * Module {
 *   // this is actually the "exports" inside among "exports.__esModule", "exports.[named]", and "exports.default"
 *   default: {
 *     __esModule: true,
 *     // This is the actual "exports.default"
 *     default: xxx
 *   }
 * }
 * ```
 */
const interop = <T>(imported: Promise<object>): Promise<HtmlnanoModule<T>> => imported.then((mod) => {
    let htmlnanoModule;
    while ('default' in mod) {
        htmlnanoModule = mod;
        mod = mod.default as object;
        // If we find any htmlnano module hook methods, we know this object is a htmlnano module, return directly
        if ('onAttrs' in mod || 'onContent' in mod || 'onNode' in mod) {
            return mod as HtmlnanoModule<T>;
        }
    }

    if (htmlnanoModule && typeof htmlnanoModule.default === 'function') {
        return htmlnanoModule as HtmlnanoModule<T>;
    }

    throw new TypeError('The imported module is not a valid htmlnano module');
});

const modules = {
    collapseAttributeWhitespace: () => interop(import('./_modules/collapseAttributeWhitespace')),
    collapseBooleanAttributes: () => interop(import('./_modules/collapseBooleanAttributes')),
    collapseWhitespace: () => interop(import('./_modules/collapseWhitespace')),
    custom: () => interop(import('./_modules/custom')),
    deduplicateAttributeValues: () => interop(import('./_modules/deduplicateAttributeValues')),
    // example: () => import('./_modules/example.mjs'),
    mergeScripts: () => interop(import('./_modules/mergeScripts')),
    mergeStyles: () => interop(import('./_modules/mergeStyles')),
    minifyCharacterReferences: () => interop(import('./_modules/minifyCharacterReferences')),
    minifyConditionalComments: () => interop(import('./_modules/minifyConditionalComments')),
    minifyCss: () => interop(import('./_modules/minifyCss')),
    minifyHtmlTemplate: () => interop(import('./_modules/minifyHtmlTemplate')),
    minifyJs: () => interop(import('./_modules/minifyJs')),
    minifyJson: () => interop(import('./_modules/minifyJson')),
    minifyAttributes: () => interop(import('./_modules/minifyAttributes')),
    minifySvg: () => interop(import('./_modules/minifySvg')),
    minifyUrls: () => interop(import('./_modules/minifyUrls')),
    normalizeAttributeValues: () => interop(import('./_modules/normalizeAttributeValues')),
    normalizeDoctype: () => interop(import('./_modules/normalizeDoctype')),
    removeAttributeQuotes: () => interop(import('./_modules/removeAttributeQuotes')),
    removeComments: () => interop(import('./_modules/removeComments')),
    removeEmptyAttributes: () => interop(import('./_modules/removeEmptyAttributes')),
    removeEmptyElements: () => interop(import('./_modules/removeEmptyElements')),
    removeOptionalTags: () => interop(import('./_modules/removeOptionalTags')),
    removeRedundantAttributes: () => interop(import('./_modules/removeRedundantAttributes')),
    removeUnusedCss: () => interop(import('./_modules/removeUnusedCss')),
    removeXmlLeftovers: () => interop(import('./_modules/removeXmlLeftovers')),
    sortAttributes: () => interop(import('./_modules/sortAttributes')),
    sortAttributesWithLists: () => interop(import('./_modules/sortAttributesWithLists'))
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- module options vary per module
} satisfies Record<string, () => Promise<HtmlnanoModule<any>>>;

const htmlnano = Object.assign(function htmlnano(optionsRun: HtmlnanoOptions = {}, presetRun?: HtmlnanoPreset) {
    const [configuredOptions, preset] = loadConfig(optionsRun, presetRun);

    const minifier: PostHTML.Plugin<never> = async (_tree) => {
        const tree = (_tree as unknown) as PostHTMLTreeLike;

        const nodeHandlers: HtmlnanoModuleNodeHandler[] = [];
        const attrsHandlers: HtmlnanoModuleAttrsHandler[] = [];
        const contentsHandlers: HtmlnanoModuleContentHandler[] = [];
        const finalPasses: Array<(tree: PostHTMLTreeLike) => Promise<PostHTMLTreeLike>> = [];

        // Each invocation needs its own identity for state shared by module hooks.
        const options = { ...preset, ...configuredOptions };
        let promise = Promise.resolve(tree);

        const nonModuleOptions = new Set(['skipInternalWarnings']);

        for (const [moduleName, moduleOptions] of Object.entries(options)) {
            if (nonModuleOptions.has(moduleName)) {
                continue;
            }
            if (!moduleOptions) {
                // The module is disabled
                continue;
            }

            if (!hasOwn(safePreset, moduleName)) {
                throw new Error('Module "' + moduleName + '" is not defined');
            }

            if (hasOwn(optionalDependencies, moduleName)) {
                const modules = optionalDependencies[moduleName as keyof typeof optionalDependencies];
                await Promise.all(modules.map(async (dependency) => {
                    try {
                        await import(dependency);
                    } catch (e: unknown) {
                        if (typeof e === 'object' && e !== null && 'code' in e && typeof e.code === 'string') {
                            if (e.code === 'MODULE_NOT_FOUND' || e.code === 'ERR_MODULE_NOT_FOUND') {
                                if (!options.skipInternalWarnings) {
                                    console.warn(`You have to install "${dependency}" in order to use htmlnano's "${moduleName}" module`);
                                    return;
                                }
                            }

                            throw e;
                        }
                    }
                }));
            }

            const mod: HtmlnanoModule = hasOwn(modules, moduleName)
                ? (await (modules[moduleName as keyof typeof modules]())) as HtmlnanoModule
                : (await import(`./_modules/${moduleName}.mjs`)) as HtmlnanoModule;

            // `moduleName` is a validated module key (see the `safePreset` check
            // above), so the corresponding option value is typed by HtmlnanoOptions.
            const typedModuleOptions = moduleOptions as ModuleOptions[keyof ModuleOptions];

            if (typeof mod.onAttrs === 'function') {
                attrsHandlers.push(mod.onAttrs(options, typedModuleOptions));
            }
            if (typeof mod.onContent === 'function') {
                contentsHandlers.push(mod.onContent(options, typedModuleOptions));
            }
            if (typeof mod.onNode === 'function') {
                nodeHandlers.push(mod.onNode(options, typedModuleOptions));
            }
            if (typeof mod.default === 'function') {
                const runModule = async (tree: PostHTMLTreeLike) => await mod.default!(tree, options, typedModuleOptions);

                if (finalPassModules.has(moduleName)) {
                    finalPasses.push(runModule);
                } else {
                    promise = promise.then(runModule);
                }
            }
        }

        const runFinalPasses = async (tree: PostHTMLTreeLike) => {
            for (const runModule of finalPasses) {
                tree = await runModule(tree);
            }
            if (options.removeOptionalTags) selfCloseForeignElements(tree);
            return tree;
        };

        if (attrsHandlers.length + contentsHandlers.length + nodeHandlers.length === 0) {
            return promise.then(runFinalPasses);
        }

        return promise.then((tree) => {
            tree.walk((node) => {
                if (node) {
                    if (node.attrs && typeof node.attrs === 'object') {
                        // Convert all attrs' key to lower case
                        let newAttrsObj: Record<string, string | boolean | void> = {};
                        Object.entries(node.attrs).forEach(([attrName, attrValue]) => {
                            newAttrsObj[attrName.toLowerCase()] = attrValue;
                        });

                        for (const handler of attrsHandlers) {
                            newAttrsObj = handler(newAttrsObj, node);
                        }

                        node.attrs = newAttrsObj as PostHTML.NodeAttributes;
                    }

                    if (node.content && !serializedContentNodes.has(node)) {
                        node.content = typeof node.content === 'string' ? [node.content] : node.content;

                        if (Array.isArray(node.content) && node.content.length > 0) {
                            for (const handler of contentsHandlers) {
                                const result = handler(node.content ?? [], node);
                                node.content = Array.isArray(result) ? result : [result];
                            }
                        }
                    }

                    for (const handler of nodeHandlers) {
                        if (handler) {
                            node = handler(node) as PostHTML.Node;
                        }
                    }
                }

                return node;
            });

            return tree;
        }).then(runFinalPasses);
    };

    return minifier;
}, {
    presets,
    parser,
    render,
    getRequiredOptionalDependencies,
    process,
    htmlMinimizerWebpackPluginMinify,
    loadConfig
});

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

export function process(
    html: string,
    options?: HtmlnanoOptions,
    preset?: HtmlnanoPreset,
    postHtmlOptions?: Omit<PostHTML.Options, 'render'> & ParserOptions & RenderOptions
) {
    // PostHTML's bundled parser treats textarea content as HTML rather than RCDATA.
    const settings = { ...postHtmlOptions, parser: postHtmlOptions?.parser ?? parser, render: undefined };
    const processor = posthtml([htmlnano(options, preset)]);
    // PostHTML stores options.render globally, even for concurrent processors.
    // Bind the renderer to this instance for tree.render and the lazy HTML getter.
    Object.assign(processor, { render });
    return processor.process(html, settings).then(({ tree, messages }) => ({
        tree,
        messages,
        get html() {
            return render(tree, settings);
        }
    }));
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

export default htmlnano;

if (typeof module !== 'undefined') {
    // exporting the callable replaces the exports object, dropping the bundler's
    // exports.default, so re-attach it for interop consumers and for internal
    // modules that import htmlnano itself
    module.exports = Object.assign(htmlnano, { default: htmlnano });
}
