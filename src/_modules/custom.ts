import type { ModuleSettings } from './index.js';
import { prepareTree } from '../parser.js';
import type { HtmlnanoModule } from '../types.js';

/** Custom plugins run sequentially and may replace the root array. */
export const customModule: HtmlnanoModule<ModuleSettings<'custom'>> = (plugins, context) => ({
    async run(tree) {
        for (const plugin of Array.isArray(plugins) ? plugins : [plugins]) {
            if (plugin) {
                tree = await plugin(tree, context.options, context) ?? tree;
                prepareTree(tree, context.parserOptions);
            }
        }
        return tree;
    }
});
