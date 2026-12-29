import type { ModuleSettings } from './index.js';
import { attributeName, asciiLowercase, lookupAttributes } from '../names.js';
import { createAttributeSizer } from './minifyCharacterReferences.js';
import { decodeAttribute, encodeAttribute } from '../entities.js';
import { extractTextContentFromNode, getTagName, hasOwn, normalizeMimeType, transformStringAttributes } from '../helpers.js';
import type { HtmlnanoModule } from '../types.js';

const rNodeAttrsTypeJson = /(?:\/|\+)json$/i;

/** Remove JSON whitespace without reserializing numbers or object members. */
function minifyJson(content: string): string | null {
    try {
        // Validation alone may round numbers, but the parsed value is discarded.
        JSON.parse(content);
        // Match complete strings before whitespace to preserve their contents.
        return content.replace(/"(?:[^"\\]|\\[\s\S])*"|[\t\n\r ]+/g, (token) => {
            return token[0] === '"' ? JSON.stringify(JSON.parse(token)) : '';
        });
    } catch {
        return null;
    }
}

export const minifyJsonModule: HtmlnanoModule<ModuleSettings<'minifyJson'>> = (moduleOptions, context) => ({
    run(tree) {
        const attributes = typeof moduleOptions === 'object' ? moduleOptions.attributes : undefined;
        const autoDetect = typeof moduleOptions === 'object' && moduleOptions.autoDetect === true;
        if ((!attributes?.length && !autoDetect) || context.parserOptions.xmlMode) return;

        const size = autoDetect ? createAttributeSizer(tree, context) : undefined;
        const attributeNames = new Set((attributes ?? []).map(asciiLowercase));

        transformStringAttributes(tree, (value, name, node) => {
            const lowerName = attributeName(node, name);
            const explicitlySelected = attributeNames.has(lowerName);
            const detected = autoDetect && lowerName.startsWith('data-');
            if (!explicitlySelected && !detected) return undefined;

            const decoded = decodeAttribute(value);
            // Reject ordinary attribute data before attempting JSON parsing.
            if (!explicitlySelected && !/^[\t\n\r ]*(?:\{[\s\S]*\}|\[[\s\S]*\])[\t\n\r ]*$/.test(decoded)) return undefined;
            const minified = minifyJson(decoded);
            if (minified === null) return undefined;

            const encoded = encodeAttribute(minified);
            if (!explicitlySelected && size && size(node, name, encoded) >= size(node, name, value)) return undefined;
            return encoded;
        });
    },
    visit(node) {
        const content = node.children;
        if (!content.length) return;
        if (getTagName(node) !== 'script') {
            return;
        }

        // Skip SRI, reasons are documented in "minifyJs" module
        const attrs = lookupAttributes(node, true);
        if (hasOwn(attrs, 'integrity')) {
            return;
        }

        const nodeType = typeof attrs.type === 'string'
            ? normalizeMimeType(attrs.type)
            : undefined;

        if (nodeType && rNodeAttrsTypeJson.test(nodeType)) {
            if (!content.every(child => child.type === 'text')) return;
            const minified = minifyJson(extractTextContentFromNode(node));
            if (minified !== null) {
                // Prevent script breakout and comment/double-escaped states.
                node.children = [{ type: 'text', value: minified.replace(/</g, '\\u003C') }];
            }
        }
    }
});
