import { render } from '../render.js';
import { decodeHTMLAttribute } from 'entities';
import { Buffer } from 'node:buffer';
import { getTagName, normalizeMimeType, transformStringAttributes } from '../helpers.js';
import type { HtmlnanoMinifyJsonOptions, HtmlnanoModule } from '../types.js';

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

export const minifyJsonModule: HtmlnanoModule<boolean | HtmlnanoMinifyJsonOptions> = {
    onTree(tree, { parserOptions, renderOptions }, moduleOptions) {
        const attributes = typeof moduleOptions === 'object' ? moduleOptions.attributes : undefined;
        const autoDetect = typeof moduleOptions === 'object' && moduleOptions.autoDetect === true;
        if ((!attributes?.length && !autoDetect) || parserOptions.xmlMode) return tree;

        const attributeNames = new Set((attributes ?? []).map(name => name.toLowerCase()));

        transformStringAttributes(tree, (value, name, node) => {
            const lowerName = name.toLowerCase();
            const explicitlySelected = attributeNames.has(lowerName);
            const detected = autoDetect && lowerName.startsWith('data-');
            if (!explicitlySelected && !detected) return undefined;

            const decoded = parserOptions.decodeEntities === true ? value : decodeHTMLAttribute(value);
            // Reject ordinary attribute data before attempting JSON parsing.
            if (!explicitlySelected && !/^[\t\n\r ]*(?:\{[\s\S]*\}|\[[\s\S]*\])[\t\n\r ]*$/.test(decoded)) return undefined;
            const minified = minifyJson(decoded);
            if (minified === null) return undefined;

            // JSON escapes protect ampersands and apostrophes regardless of
            // the HTML quote style. They also survive repeated processing
            // of template trees and the parser's eager &quot; decoding.
            let encoded = minified.replace(/&/g, '\\u0026').replace(/'/g, '\\u0027');
            if (renderOptions.replaceQuote === false
                && renderOptions.quoteStyle !== 0 && renderOptions.quoteStyle !== 1) {
                encoded = encoded.replace(/"/g, '&quot;');
            }
            if (!explicitlySelected) {
                // Account for HTML escaping and quote selection before
                // automatically rewriting a value. Explicit rules retain
                // their existing behavior even when serialization grows.
                const probe = { ...node, tag: 'div', attrs: { [name]: value }, children: [] };
                const before = render(probe, renderOptions);
                probe.attrs[name] = encoded;
                const after = render(probe, renderOptions);
                if (Buffer.byteLength(after) >= Buffer.byteLength(before)) return undefined;
            }
            return encoded;
        });
        return tree;
    },
    onContent() {
        return (content, node) => {
            if (getTagName(node) !== 'script') {
                return content;
            }

            // Skip SRI, reasons are documented in "minifyJs" module
            if ('integrity' in node.attrs) {
                return content;
            }

            const nodeType = typeof node.attrs.type === 'string'
                ? normalizeMimeType(node.attrs.type)
                : undefined;

            if (nodeType && rNodeAttrsTypeJson.test(nodeType)) {
                if (!content.every(child => child.type === 'text')) return content;
                const minified = minifyJson(content.map(child => child.value).join(''));
                if (minified !== null) {
                    // Prevent script breakout and comment/double-escaped states.
                    return [{ type: 'text', value: minified.replace(/</g, '\\u003C') }];
                }
            }

            return content;
        };
    }
};
