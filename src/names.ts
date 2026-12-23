import { decodeHTMLAttribute } from 'entities';
import type { HtmlAttributes, HtmlElement, HtmlNode } from './types.js';

export type Namespace = 'html' | 'svg' | 'math' | 'xml';

// Keep internal lookup information out of the public, serializable tree.
const namespaces = new WeakMap<HtmlElement, Namespace>();
const spellings = new WeakMap<HtmlElement, Map<string, string>>();

export function asciiLowercase(value: string): string {
    return /[A-Z]/.test(value) ? value.replace(/[A-Z]/g, char => char.toLowerCase()) : value;
}

export function namespaceOf(node: HtmlElement): Namespace {
    return namespaces.get(node) ?? 'html';
}

export function getTagName(node: HtmlNode | null | undefined): string {
    if (node?.type !== 'element') return '';
    const namespace = namespaceOf(node);
    if (namespace === 'xml') return node.tag;
    const name = asciiLowercase(node.tag);
    return namespace === 'html' || name === namespace ? name : node.tag;
}

export function attributeName(node: HtmlElement, key: string): string {
    return namespaceOf(node) === 'html' ? asciiLowercase(key) : key;
}

/** Resolve a normalized lookup name back to its original key for edits. */
export function attributeKey(node: HtmlElement, name: string): string {
    return spellings.get(node)?.get(name) ?? name;
}

/** Read-only lookup for passes that compare several attributes together. */
export function lookupAttributes(node: HtmlElement, decode = false): Readonly<HtmlAttributes> {
    if (!decode && !spellings.has(node)) return node.attrs;
    return Object.fromEntries(Object.entries(node.attrs).map(([key, value]) => [
        attributeName(node, key),
        decode && typeof value === 'string' ? decodeHTMLAttribute(value) : value
    ]));
}

export function setNames(node: HtmlElement, namespace: Namespace, lowerTags = false, lowerAttrs = false): void {
    spellings.delete(node);
    if (namespace !== 'html') {
        namespaces.set(node, namespace);
        return;
    }
    namespaces.delete(node);
    if (lowerTags) node.tag = asciiLowercase(node.tag);
    const keys = Object.keys(node.attrs);
    if (!keys.some(key => /[A-Z]/.test(key))) return;

    const first = new Map<string, string>();
    for (const key of keys) {
        const name = asciiLowercase(key);
        if (!first.has(name)) first.set(name, key);
        else if (!lowerAttrs) delete node.attrs[key];
    }
    if (lowerAttrs) {
        node.attrs = Object.fromEntries(Array.from(first, ([name, key]) => [name, node.attrs[key]]));
    } else {
        spellings.set(node, first);
    }
}
