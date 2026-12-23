import { attributeName, asciiLowercase, lookupAttributes } from '../names.js';
import { render } from '../render.js';
import { decodeAttribute, encodeAttribute } from '../entities.js';
import { Buffer } from 'node:buffer';
import { getTagName, hasOwn, normalizeMimeType, transformStringAttributes } from '../helpers.js';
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

export const minifyJsonModule: HtmlnanoModule<boolean | HtmlnanoMinifyJsonOptions> = (moduleOptions, { parserOptions, renderOptions }) => ({
    run(tree) {
        const attributes = typeof moduleOptions === 'object' ? moduleOptions.attributes : undefined;
        const autoDetect = typeof moduleOptions === 'object' && moduleOptions.autoDetect === true;
        if ((!attributes?.length && !autoDetect) || parserOptions.xmlMode) return;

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
            const minified = minifyJson(content.map(child => child.value).join(''));
            if (minified !== null) {
                // Prevent script breakout and comment/double-escaped states.
                node.children = [{ type: 'text', value: minified.replace(/</g, '\\u003C') }];
            }
        }
    }
});
