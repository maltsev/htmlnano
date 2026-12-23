import type { HtmlnanoOptions, ProcessingContext, ProcessOptions } from './types.js';

// Configuration can contain callbacks and plugin instances. Copy mutable data
// containers while retaining the behavior of objects with custom prototypes.
function copySettings<T>(value: T, seen = new Map<object, unknown>()): T {
    if (!value || typeof value !== 'object') return value;
    if (value instanceof URL) return new URL(value.href) as T;
    if (seen.has(value)) return seen.get(value) as T;

    const prototype = Object.getPrototypeOf(value) as object | null;
    let copy: object;
    if (value instanceof RegExp) {
        // Preserve custom matcher callbacks when copying enumerable properties below.
        copy = new RegExp(value);
    } else if (Array.isArray(value)) {
        copy = new Array<unknown>(value.length);
    } else if (prototype === Object.prototype || prototype === null) {
        copy = Object.create(prototype) as object;
    } else {
        return value;
    }
    seen.set(value, copy);
    for (const [key, item] of Object.entries(value)) {
        Object.defineProperty(copy, key, {
            value: copySettings(item, seen), enumerable: true, writable: true, configurable: true
        });
    }
    return copy as T;
}

export function createContext(options: HtmlnanoOptions = {}, settings: ProcessOptions = {}): ProcessingContext {
    const { singleTags, closingSingleTag, quoteAllAttributes, replaceQuote, quoteStyle, ...parserOptions } = copySettings(settings);
    const resolved = copySettings(options);
    let quoteAll = quoteAllAttributes;
    return {
        options: resolved,
        parserOptions: { ...parserOptions, decodeEntities: false },
        renderOptions: {
            singleTags, closingSingleTag, xmlMode: parserOptions.xmlMode, replaceQuote, quoteStyle,
            // Custom modules may change either preference during processing.
            get quoteAllAttributes() {
                const remove = resolved.removeAttributeQuotes;
                if (typeof remove === 'object' && remove?.force) return false;
                return quoteAll ?? (remove ? false : undefined);
            },
            set quoteAllAttributes(value) {
                quoteAll = value;
            }
        },
        state: {}
    };
}

export function createChildContext(parent: ProcessingContext, overrides: HtmlnanoOptions): ProcessingContext {
    return createContext(
        { ...parent.options, ...overrides },
        { ...parent.parserOptions, ...parent.renderOptions }
    );
}
