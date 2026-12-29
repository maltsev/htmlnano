import type { HtmlnanoControls, HtmlnanoOptions, HtmlTree, ModuleInstance, ProcessingContext } from '../types.js';
import { hasOwn } from '../helpers.js';
import { collapseAttributeWhitespaceModule } from './collapseAttributeWhitespace.js';
import { collapseBooleanAttributesModule } from './collapseBooleanAttributes.js';
import { collapseWhitespaceModule } from './collapseWhitespace.js';
import { customModule } from './custom.js';
import { deduplicateAttributeValuesModule } from './deduplicateAttributeValues.js';
import { mergeScriptsModule } from './mergeScripts.js';
import { mergeStylesModule } from './mergeStyles.js';
import { minifyAttributesModule } from './minifyAttributes.js';
import { minifyCharacterReferencesModule } from './minifyCharacterReferences.js';
import { minifyConditionalCommentsModule } from './minifyConditionalComments.js';
import { minifyCssModule } from './minifyCss.js';
import { minifyHtmlTemplateModule } from './minifyHtmlTemplate.js';
import { minifyJsModule } from './minifyJs.js';
import { minifyJsonModule } from './minifyJson.js';
import { minifySvgModule } from './minifySvg.js';
import { minifyUrlsModule } from './minifyUrls.js';
import { normalizeAttributeValuesModule } from './normalizeAttributeValues.js';
import { normalizeDoctypeModule } from './normalizeDoctype.js';
import { removeCommentsModule } from './removeComments.js';
import { removeEmptyAttributesModule } from './removeEmptyAttributes.js';
import { removeEmptyElementsModule } from './removeEmptyElements.js';
import { removeOptionalTagsModule } from './removeOptionalTags.js';
import { removeRedundantAttributesModule } from './removeRedundantAttributes.js';
import { cssRemovalBackend, removeUnusedCssModule } from './removeUnusedCss.js';
import { removeXmlLeftoversModule } from './removeXmlLeftovers.js';
import { sortAttributesModule } from './sortAttributes.js';
import { sortAttributesWithListsModule } from './sortAttributesWithLists.js';

// Inject the runner so nested modules don't import their own registry at runtime.
export type RunTree = (tree: HtmlTree, context: ProcessingContext) => Promise<HtmlTree>;
export type InternalModule<T = boolean> = (settings: T, context: ProcessingContext, runTree: RunTree) => ModuleInstance;

export type ModuleName = Exclude<keyof HtmlnanoOptions, keyof HtmlnanoControls>;
export type ModuleSettings<K extends ModuleName> = NonNullable<HtmlnanoOptions[K]>;

type ModuleRegistry = {
    [K in ModuleName]: {
        create: InternalModule<ModuleSettings<K>>;
        dependencies?: string[] | ((options: HtmlnanoOptions) => string[]);
    };
};

// Registration order governs both tree passes and the subsequent shared walk.
export const modules: ModuleRegistry = {
    normalizeAttributeValues: { create: normalizeAttributeValuesModule },
    removeEmptyAttributes: { create: removeEmptyAttributesModule },
    collapseAttributeWhitespace: { create: collapseAttributeWhitespaceModule },
    removeRedundantAttributes: { create: removeRedundantAttributesModule },
    removeXmlLeftovers: { create: removeXmlLeftoversModule },
    collapseBooleanAttributes: { create: collapseBooleanAttributesModule },
    deduplicateAttributeValues: { create: deduplicateAttributeValuesModule },
    minifyAttributes: { create: minifyAttributesModule },
    minifyUrls: { create: minifyUrlsModule, dependencies: ['relateurl', 'srcset', 'terser'] },
    sortAttributes: { create: sortAttributesModule },
    sortAttributesWithLists: { create: sortAttributesWithListsModule },
    collapseWhitespace: { create: collapseWhitespaceModule },
    minifyCharacterReferences: { create: minifyCharacterReferencesModule },
    removeComments: { create: removeCommentsModule },
    removeEmptyElements: { create: removeEmptyElementsModule },
    minifyConditionalComments: { create: minifyConditionalCommentsModule },
    normalizeDoctype: { create: normalizeDoctypeModule },
    mergeStyles: { create: mergeStylesModule },
    mergeScripts: { create: mergeScriptsModule },
    minifyCss: { create: minifyCssModule, dependencies: ['cssnano', 'postcss'] },
    minifyHtmlTemplate: { create: minifyHtmlTemplateModule },
    minifyJs: { create: minifyJsModule, dependencies: ['terser'] },
    minifyJson: { create: minifyJsonModule },
    minifySvg: { create: minifySvgModule, dependencies: ['svgo'] },
    removeUnusedCss: { create: removeUnusedCssModule, dependencies: options => [cssRemovalBackend(options.removeUnusedCss)] },
    custom: { create: customModule },
    removeOptionalTags: { create: removeOptionalTagsModule }
};

const moduleOrder = Object.keys(modules) as ModuleName[];

export function enabledModules(options: HtmlnanoOptions): ModuleName[] {
    const { skipInternalWarnings: _warnings, removeAttributeQuotes: _quotes, ...settings } = options;
    for (const name of Object.keys(settings)) {
        if (!hasOwn(modules, name)) {
            throw new Error(`Module "${name}" is not defined`);
        }
    }
    return moduleOrder.filter(name => hasOwn(settings, name) && settings[name]);
}

export function requiredDependencies(options: HtmlnanoOptions, enabled: ModuleName[]): string[] {
    const dependencies = enabled.flatMap((name) => {
        const packages = modules[name].dependencies ?? [];
        return typeof packages === 'function' ? packages(options) : packages;
    });
    return [...new Set(dependencies)];
}
