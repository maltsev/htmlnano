import { walkElements } from './tree.js';
import { render } from './render.js';
import { parser, prepareTree } from './parser.js';
import type { ModuleInstance, ProcessingContext, HtmlInput, HtmlTree } from './types.js';
import { modules } from './_modules/index.js';
import type { ModuleName, RunTree } from './_modules/index.js';

function createModule<K extends ModuleName>(name: K, context: ProcessingContext, runTree: RunTree): ModuleInstance | undefined {
    const settings = context.options[name];
    return settings ? modules[name].create(settings, context, runTree) : undefined;
}

export async function processInput(input: HtmlInput, context: ProcessingContext, enabled: ModuleName[]) {
    const tree = typeof input === 'string' ? parser(input, context.parserOptions) : prepareTree(input, context.parserOptions);
    const result = await minifyTree(tree, context, enabled);
    return {
        tree: result,
        get html() {
            return render(result, context.renderOptions);
        }
    };
}

async function minifyTree(tree: HtmlTree, context: ProcessingContext, enabled: ModuleName[]): Promise<HtmlTree> {
    // Child contexts can disable passes from the resolved schedule.
    function runChild(nodes: HtmlTree, child: ProcessingContext) {
        return minifyTree(nodes, child, enabled);
    }

    const visitors: NonNullable<ModuleInstance['visit']>[] = [];
    const finalizers: NonNullable<ModuleInstance['finalize']>[] = [];
    for (const name of enabled) {
        const instance = createModule(name, context, runChild);
        if (instance?.run) tree = await instance.run(tree) ?? tree;
        if (instance?.visit) visitors.push(instance.visit);
        if (instance?.finalize) finalizers.push(instance.finalize);
    }

    if (visitors.length) {
        walkElements(tree, (element) => {
            for (const visit of visitors) visit(element);
        });
    }

    for (const finalize of finalizers) await finalize(tree);
    return tree;
}
