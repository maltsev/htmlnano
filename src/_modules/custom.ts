import type { CustomModule, HtmlnanoModule } from '../types.js';

/** Meta-module that runs custom modules */
export const customModule: HtmlnanoModule<CustomModule[]> = {
    onTree: async function custom(tree, options, customModules) {
        if (!customModules) {
            return tree;
        }

        if (!Array.isArray(customModules)) {
            customModules = [customModules];
        }

        for (const customModule of customModules) {
            if (customModule) {
                tree = await customModule(tree, options);
            }
        }

        return tree;
    }
};
