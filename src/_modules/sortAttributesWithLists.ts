import type { ModuleSettings } from './index.js';
import { attributeName } from '../names.js';
import { walkElements } from '../tree.js';
import { getTagName } from '../helpers.js';
// class, rel, ping
import { decodeAttribute } from '../entities.js';
import type { HtmlAttributes, HtmlnanoModule, HtmlTree } from '../types.js';
import { isListAttribute } from './collapseAttributeWhitespace.js';
import {
    resolveSortType

} from './helpers/sortAttributesShared.js';

class ListAttributeTokenChain {
    /** <attr, frequency> */
    tokenCounts = new Map<string, number>();
    sortedTokens: string[] | null = null;

    addFromNodeAttrsArray(attrValuesArray: string[]) {
        attrValuesArray.forEach((attrValue) => {
            if (!attrValue) {
                return;
            }

            if (this.tokenCounts.has(attrValue)) {
                this.tokenCounts.set(attrValue, this.tokenCounts.get(attrValue)! + 1);
            } else {
                this.tokenCounts.set(attrValue, 1);
            }
        });
    }

    createSortOrder() {
        const nextSortOrder = [...this.tokenCounts.entries()];
        nextSortOrder.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

        this.sortedTokens = nextSortOrder.map(i => i[0]);
    }

    sortFromNodeAttrsArray(attrValuesArray: string[]) {
        const resultArray: string[] = [];
        const tokenCounts = new Map<string, number>();

        attrValuesArray.forEach((attrValue) => {
            if (!attrValue) {
                return;
            }

            tokenCounts.set(attrValue, (tokenCounts.get(attrValue) ?? 0) + 1);
        });

        if (!this.sortedTokens) {
            this.createSortOrder();
        }

        this.sortedTokens!.forEach((k) => {
            const count = tokenCounts.get(k);
            if (!count) {
                return;
            }

            for (let i = 0; i < count; i += 1) {
                resultArray.push(k);
            }
        });

        return resultArray;
    }
}

/** Sort values inside list-like attributes (e.g. class, rel) */
export const sortAttributesWithListsModule: HtmlnanoModule<ModuleSettings<'sortAttributesWithLists'>> = moduleOptions => ({
    run(tree) {
        const sortType = resolveSortType(moduleOptions);

        if (sortType === 'alphabetical') {
            return sortAttributesWithListsInAlphabeticalOrder(tree);
        }

        if (sortType === 'frequency') {
            return sortAttributesWithListsByFrequency(tree);
        }
    }
});

function splitListAttributeValues(attrValue: string) {
    return attrValue.split(/[\t\n\f\r ]+/).filter(Boolean);
}

function walkListAttributes(
    tree: HtmlTree,
    walkFn: (nodeAttrs: HtmlAttributes, attrName: string, attrValues: string, normalizedName: string) => void
) {
    walkElements(tree, (node) => {
        const tagName = getTagName(node) || undefined;

        Object.entries(node.attrs).forEach(([attrName, attrValues]) => {
            const attrNameLower = attributeName(node, attrName);
            if (!isListAttribute(attrNameLower, tagName) || typeof attrValues !== 'string') {
                return;
            }

            if (attrNameLower === 'dropzone') {
                // With conflicting operations, the historical dropzone algorithm
                // uses the first one. References can hide operations or separators.
                const operations = new Set(splitListAttributeValues(decodeAttribute(attrValues))
                    .filter(value => /^(copy|move|link)$/i.test(value))
                    .map(value => value.toLowerCase()));
                if (operations.size > 1) return;
            }

            walkFn(node.attrs, attrName, attrValues, attrNameLower);
        });
    });
}

function sortAttributesWithListsInAlphabeticalOrder(tree: HtmlTree) {
    walkListAttributes(tree, (nodeAttrs, attrName, attrValues) => {
        const values = splitListAttributeValues(attrValues);
        if (values.length < 2) {
            return;
        }

        nodeAttrs[attrName] = values.sort((a, b) => {
            // @ts-expect-error -- deliberately use minus operator to sort things
            return typeof a.localeCompare === 'function' ? a.localeCompare(b) : a - b;
        }).join(' ');
    });
}

function sortAttributesWithListsByFrequency(tree: HtmlTree) {
    const tokenChainObj = Object.create(null) as Record<string, ListAttributeTokenChain>;

    // Traverse through tree to get frequency
    walkListAttributes(tree, (_nodeAttrs, _attrName, attrValues, attrNameLower) => {
        tokenChainObj[attrNameLower] = tokenChainObj[attrNameLower] || new ListAttributeTokenChain();
        tokenChainObj[attrNameLower].addFromNodeAttrsArray(splitListAttributeValues(attrValues));
    });

    // Traverse through tree again, this time sort the attribute values
    walkListAttributes(tree, (nodeAttrs, attrName, attrValues, attrNameLower) => {
        if (!tokenChainObj[attrNameLower]) {
            return;
        }

        nodeAttrs[attrName] = tokenChainObj[attrNameLower].sortFromNodeAttrsArray(splitListAttributeValues(attrValues)).join(' ');
    });
}
