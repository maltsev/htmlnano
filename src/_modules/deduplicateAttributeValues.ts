import { attributeName } from '../names.js';
import { getTagName } from '../helpers.js';
import { decodeAttribute } from '../entities.js';
import type { HtmlnanoModule } from '../types.js';
import { isListAttribute } from './collapseAttributeWhitespace.js';

const caseInsensitiveListAttributes = new Set([
    'rel',
    'sandbox',
    'dropzone',
    'sizes'
]);

function getDeduplicationKey(attrNameLower: string, attrValue: string) {
    if (!caseInsensitiveListAttributes.has(attrNameLower)) {
        return attrValue;
    }

    return attrValue.replace(/[A-Z]/g, char => char.toLowerCase());
}

/** Deduplicate values inside list-like attributes (e.g. class, rel) */
export const deduplicateAttributeValuesModule: HtmlnanoModule = () => ({
    visit(node) {
        const { attrs } = node;
        const tagName = getTagName(node) || undefined;

        Object.keys(attrs).forEach((attrName) => {
            const attrNameLower = attributeName(node, attrName);
            // Each ping URL triggers a request, including repeated URLs.
            if (attrNameLower === 'ping') {
                return;
            }

            if (!isListAttribute(attrNameLower, tagName)) {
                return;
            }

            if (typeof attrs[attrName] !== 'string') {
                return;
            }

            const attrValues = attrs[attrName].split(/[\t\n\f\r ]/);
            const uniqueAttrValues = new Set<string>();
            const deduplicatedAttrValues: string[] = [];

            attrValues.forEach((attrValue) => {
                if (!attrValue) {
                    // Keep whitespaces
                    deduplicatedAttrValues.push('');
                    return;
                }

                // Compare browser values, keeping the first source spelling.
                // Lowercasing references themselves can confuse &Tab; with
                // &tab; and remove security tokens such as noopener.
                const deduplicationKey = getDeduplicationKey(attrNameLower, decodeAttribute(attrValue));
                if (uniqueAttrValues.has(deduplicationKey)) {
                    return;
                }

                deduplicatedAttrValues.push(attrValue);
                uniqueAttrValues.add(deduplicationKey);
            });

            attrs[attrName] = deduplicatedAttrValues.join(' ');
        });
    }
});
