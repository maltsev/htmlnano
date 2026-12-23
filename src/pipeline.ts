import { walkElements } from './tree.js';
import { render } from './render.js';
import { parser } from './parser.js';
import { hasOwn } from './helpers.js';
import type { HtmlnanoModule, ModuleInstance, HtmlnanoOptions, ProcessingContext, HtmlInput, HtmlTree } from './types.js';
import { selfCloseForeignElements } from './_modules/helpers/selfCloseForeignElements.js';
import * as modules from './_modules/index.js';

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

export async function processInput(input: HtmlInput, context: ProcessingContext) {
    const tree = typeof input === 'string' ? parser(input, context.parserOptions) : input;
    const result = await minifyTree(tree, context);
    return {
        tree: result,
        get html() {
            return render(result, context.renderOptions);
        }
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
