import { walk } from '../tree.js';
/**
 * It is an example htmlnano module.
 */

import type { HtmlnanoModule } from '../types';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- example interface
export interface ModuleOptions {
    // Define module options here, if needed
}

export const exampleModule: HtmlnanoModule<ModuleOptions> = {
    /**
     * Modify attributes of node. Optional.
     *
     * @param {import('../types').ProcessingContext} context - Settings and state for this run
     * @param {ModuleOptions} moduleOptions — Module options. For most modules this is just "true" (indication that the module was enabled)
     * @return {Function} - Return a function that takes attribute object and the node (for the context), and returns the modified attribute object
     */
    onAttrs(context, moduleOptions) {
        // you can run some init operation here
        return (attrs, node) => {
            // You can modify "attrs" based on "node"
            const newAttrs = { ...attrs };

            return newAttrs; // ... then return the modified attrs
        };
    },

    /**
     * Modify content of node. Optional.
     *
     * @param {import('../types').ProcessingContext} context - Settings and state for this run
     * @param {ModuleOptions} moduleOptions — Module options. For most modules this is just "true" (indication that the module was enabled)
     * @return {Function} - Return a function that takes contents (an array of HtmlNode objects) and the node (for the context), and returns the modified content array.
     */
    onContent(context, moduleOptions) {
        // you can run some init operation here
        return (content, node) => {
            // Same goes the "content"

            return content; // ... return modified content here
        };
    },

    /**
     * It is possible to modify entire node as well. Optional.
     * @param {import('../types').ProcessingContext} context - Settings and state for this run
     * @param {ModuleOptions} moduleOptions — Module options. For most modules this is just "true" (indication that the module was enabled)
     * @return {Function} - Return a function that takes the node, and returns the new, modified node.
     */
    onNode(context, moduleOptions) {
        // you can run some init operation here

        return (node) => {
            return node; // ... return new node here
        };
    },

    /**
     * If you need to access the entire tree (for context like previous and next nodes, parent nodes, etc.)
     * Modify the entire tree. Optional.
     *
     * @param {import('../types').HtmlTree} tree - Parsed HTML tree
     * @param {import('../types').ProcessingContext} context - Settings and state for this run
     * @param {ModuleOptions} moduleOptions — Module options. For most modules this is just "true" (indication that the module was enabled)
     * @return {object | Promise} - Return the modified tree.
     */
    onTree(tree, context, moduleOptions) {
        // You can traverse the tree...
        walk(tree, (node) => {
            // ...and make some minifications
            return node;
        });

        // At the end you must return the tree
        return tree;
    },
};
