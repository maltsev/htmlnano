import { getTagName } from '../helpers';
import { decodeHTMLAttribute } from 'entities';
import type { HtmlnanoModule } from '../types';
import { isListAttribute } from './collapseAttributeWhitespace';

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
export const deduplicateAttributeValuesModule: HtmlnanoModule = {
    onAttrs() {
        return (attrs, node) => {
            const newAttrs = attrs;
            const tagName = getTagName(node) || undefined;

            Object.keys(attrs).forEach((attrName) => {
                const attrNameLower = attrName.toLowerCase();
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
                    const deduplicationKey = getDeduplicationKey(attrNameLower, decodeHTMLAttribute(attrValue));
                    if (uniqueAttrValues.has(deduplicationKey)) {
                        return;
                    }

                    deduplicatedAttrValues.push(attrValue);
                    uniqueAttrValues.add(deduplicationKey);
                });

                newAttrs[attrName] = deduplicatedAttrValues.join(' ');
            });

            return newAttrs;
        };
    }
};
