import type { RenderOptions } from '../render.js';
import { walk } from '../tree.js';
import { getTagName } from '../helpers';
// class, rel, ping
import { decodeHTMLAttribute } from 'entities';
import type { HtmlAttributes, HtmlnanoModule, HtmlTree, SortAttributesOption } from '../types';
import { isListAttribute } from './collapseAttributeWhitespace';
import { canRenderApostrophe } from './helpers/attributeQuoting.js';
import {
    resolveSortType

} from './helpers/sortAttributesShared';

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
export const sortAttributesWithListsModule: HtmlnanoModule<boolean | SortAttributesOption> = {
    onTree(tree, { renderOptions }, moduleOptions) {
        const sortType = resolveSortType(moduleOptions);

        if (sortType === 'alphabetical') {
            return sortAttributesWithListsInAlphabeticalOrder(tree, renderOptions);
        }

        if (sortType === 'frequency') {
            return sortAttributesWithListsByFrequency(tree, renderOptions);
        }

        // Invalid configuration
        return tree;
    }
};

function splitListAttributeValues(attrValue: string) {
    return attrValue.split(/[\t\n\f\r ]+/).filter(Boolean);
}

function stringifyListAttributeValues(values: string[], renderOptions: RenderOptions) {
    const value = values.join(' ');
    // Sorting can create a JSON-like value, which the renderer single-quotes
    // without escaping apostrophes. Keep them inside the attribute value.
    return value.includes('\'') && !canRenderApostrophe(value, renderOptions)
        ? value.replace(/'/g, '&#39;')
        : value;
}

function walkListAttributes(
    tree: HtmlTree,
    walkFn: (nodeAttrs: HtmlAttributes, attrName: string, attrValues: string) => void
) {
    walk(tree, (node) => {
        if (node.type !== 'element') {
            return node;
        }

        const tagName = getTagName(node) || undefined;

        Object.entries(node.attrs).forEach(([attrName, attrValues]) => {
            const attrNameLower = attrName.toLowerCase();
            if (!isListAttribute(attrNameLower, tagName) || typeof attrValues !== 'string') {
                return;
            }

            if (attrNameLower === 'dropzone') {
                // With conflicting operations, the historical dropzone algorithm
                // uses the first one. References can hide operations or separators.
                const operations = new Set(splitListAttributeValues(decodeHTMLAttribute(attrValues))
                    .filter(value => /^(copy|move|link)$/i.test(value))
                    .map(value => value.toLowerCase()));
                if (operations.size > 1) return;
            }

            walkFn(node.attrs, attrName, attrValues);
        });

        return node;
    });
}

function sortAttributesWithListsInAlphabeticalOrder(tree: HtmlTree, renderOptions: RenderOptions) {
    walkListAttributes(tree, (nodeAttrs, attrName, attrValues) => {
        const values = splitListAttributeValues(attrValues);
        if (values.length < 2) {
            return;
        }

        nodeAttrs[attrName] = stringifyListAttributeValues(values.sort((a, b) => {
            // @ts-expect-error -- deliberately use minus operator to sort things
            return typeof a.localeCompare === 'function' ? a.localeCompare(b) : a - b;
        }), renderOptions);
    });

    return tree;
}

function sortAttributesWithListsByFrequency(tree: HtmlTree, renderOptions: RenderOptions) {
    const tokenChainObj: Record<string, ListAttributeTokenChain> = {};

    // Traverse through tree to get frequency
    walkListAttributes(tree, (_nodeAttrs, attrName, attrValues) => {
        const attrNameLower = attrName.toLowerCase();
        tokenChainObj[attrNameLower] = tokenChainObj[attrNameLower] || new ListAttributeTokenChain();
        tokenChainObj[attrNameLower].addFromNodeAttrsArray(splitListAttributeValues(attrValues));
    });

    // Traverse through tree again, this time sort the attribute values
    walkListAttributes(tree, (nodeAttrs, attrName, attrValues) => {
        const attrNameLower = attrName.toLowerCase();
        if (!tokenChainObj[attrNameLower]) {
            return;
        }

        nodeAttrs[attrName] = stringifyListAttributeValues(
            tokenChainObj[attrNameLower].sortFromNodeAttrsArray(splitListAttributeValues(attrValues)),
            renderOptions
        );
    });

    return tree;
}
