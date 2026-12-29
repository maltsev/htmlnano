import type { ModuleSettings } from './index.js';
import { asciiLowercase } from '../names.js';
import { walkElements } from '../tree.js';
import type { HtmlAttributes, HtmlnanoModule, HtmlTree } from '../types.js';
import { resolveSortType } from './helpers/sortAttributesShared.js';

class AttributeTokenChain {
    /** <attr, frequency> */
    freqData = new Map<string, number>();
    sortOrder: Map<string, number> | null = null;

    addFromNodeAttrs(nodeAttrs: HtmlAttributes) {
        Object.keys(nodeAttrs).forEach((attrName) => {
            const attrNameLower = asciiLowercase(attrName);

            if (this.freqData.has(attrNameLower)) {
                this.freqData.set(attrNameLower, this.freqData.get(attrNameLower)! + 1);
            } else {
                this.freqData.set(attrNameLower, 1);
            }
        });
    }

    createSortOrder() {
        const _sortOrder = [...this.freqData.entries()];
        _sortOrder.sort((a, b) => {
            const freqDiff = b[1] - a[1];
            if (freqDiff !== 0) return freqDiff;

            return a[0].localeCompare(b[0]);
        });

        this.sortOrder = new Map(_sortOrder.map(([attrName], index) => [attrName, index]));
    }

    sortFromNodeAttrs(nodeAttrs: HtmlAttributes) {
        if (!this.sortOrder) {
            this.createSortOrder();
        }

        const sortOrder = this.sortOrder!;
        // Stable sorting preserves case variants and their original relative order.
        // Object.fromEntries also safely creates own properties such as __proto__.
        return Object.fromEntries(
            Object.entries(nodeAttrs).sort(([attrA], [attrB]) =>
                sortOrder.get(asciiLowercase(attrA))! - sortOrder.get(asciiLowercase(attrB))!
            )
        );
    }
}

/** Sort attributes */
export const sortAttributesModule: HtmlnanoModule<ModuleSettings<'sortAttributes'>> = moduleOptions => ({
    run(tree) {
        const sortType = resolveSortType(moduleOptions);

        if (sortType === 'alphabetical') {
            return sortAttributesInAlphabeticalOrder(tree);
        }

        if (sortType === 'frequency') {
            return sortAttributesByFrequency(tree);
        }
    }
});

function sortAttributesInAlphabeticalOrder(tree: HtmlTree) {
    walkElements(tree, (node) => {
        // Case variants must compare equally: HTML keeps the first duplicate.
        node.attrs = Object.fromEntries(
            Object.entries(node.attrs).sort(([attrA], [attrB]) =>
                asciiLowercase(attrA).localeCompare(asciiLowercase(attrB))
            )
        );
    });
}

function sortAttributesByFrequency(tree: HtmlTree) {
    const tokenchain = new AttributeTokenChain();

    // Traverse through tree to get frequency
    walkElements(tree, (node) => {
        tokenchain.addFromNodeAttrs(node.attrs);
    });

    // Traverse through tree again, this time sort the attributes
    walkElements(tree, (node) => {
        node.attrs = tokenchain.sortFromNodeAttrs(node.attrs);
    });
}
