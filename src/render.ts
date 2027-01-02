import { noscriptEnd, noscriptSource } from './noscript.js';
import { voidElements } from './htmlElements.js';
import { asciiLowercase, namespaceOf } from './names.js';
import type { HtmlAttributes, HtmlNode, HtmlElement } from './types.js';

export interface RenderOptions {
    singleTags?: (string | RegExp)[];
    closingSingleTag?: 'default' | 'slash' | 'tag';
    quoteAllAttributes?: boolean;
    xmlMode?: boolean;
    /** Escape double quotes even inside single-quoted values. */
    replaceQuote?: boolean;
    /** 0 selects automatically, 1 uses single quotes, 2 uses double quotes. */
    quoteStyle?: 0 | 1 | 2;
}

function isSingleTag(node: HtmlElement, options: RenderOptions): boolean {
    const tag = node.tag;
    const html = !options.xmlMode && namespaceOf(node) === 'html';
    const name = html ? asciiLowercase(tag) : tag;
    if (voidElements.has(name) && (html || (!node.children.length && options.closingSingleTag === 'slash'))) return true;
    return options.singleTags?.some((pattern) => {
        if (typeof pattern === 'string') return (html ? asciiLowercase(pattern) : pattern) === name;
        // A global or sticky expression would otherwise mutate the caller's lastIndex.
        return pattern.global || pattern.sticky ? new RegExp(pattern).test(tag) : pattern.test(tag);
    }) ?? false;
}

/** Serialize one source-encoded attribute, including its leading space. */
export function renderAttribute(name: string, value: string | true, options: RenderOptions): string {
    if (value === true) {
        if (!options.xmlMode) return ' ' + name;
        value = '';
    }
    if (!options.xmlMode && options.quoteAllAttributes === false && !/[\t\n\f\r "'`=<>]/.test(value)) {
        return value ? ` ${name}=${value}` : ' ' + name;
    }

    if (options.xmlMode) value = value.replace(/</g, '&lt;');
    if (options.replaceQuote) value = value.replace(/"/g, '&quot;');
    let single = options.quoteStyle === 1;
    if (!options.quoteStyle && value.includes('"')) {
        // &quot; costs five extra bytes, &#39; costs four. Prefer " on ties.
        let savings = 0;
        for (const char of value) {
            if (char === '"') savings += 5;
            if (char === '\'') savings -= 4;
        }
        single = savings > 0;
    }
    return single
        ? ` ${name}='${value.replace(/'/g, '&#39;')}'`
        : ` ${name}="${value.replace(/"/g, '&quot;')}"`;
}

function renderAttributes(attrs: HtmlAttributes, options: RenderOptions): string {
    let html = '';
    for (const [name, value] of Object.entries(attrs)) {
        html += renderAttribute(name, value, options);
    }
    return html;
}

/** Serialize parsed markup as-is, without normalizing or mutating the tree. */
export function render(
    node: HtmlNode | HtmlNode[],
    options: RenderOptions = {},
    onContentStart?: (element: HtmlElement, offset: number) => void
): string {
    let html = '';

    function emit(current: HtmlNode, atEnd: boolean): void {
        switch (current.type) {
            case 'comment':
                html += '<!--' + current.value + '-->';
                return;
            case 'text':
            case 'raw':
            case 'doctype':
            case 'cdata':
                html += current.value;
                return;
            case 'element':
                break;
            default:
                throw new TypeError('Expected an HTML node');
        }

        const { tag, attrs, children, serialization } = current;
        const single = isSingleTag(current, options);
        if (!serialization?.omitStartTag) {
            const settings = namespaceOf(current) === 'xml' && !options.xmlMode ? { ...options, xmlMode: true } : options;
            html += '<' + tag + renderAttributes(attrs, settings);
            // Separate the slash from any unquoted final attribute.
            if (serialization?.selfClosing || (single && options.closingSingleTag === 'slash')) {
                html += ' />';
            } else {
                html += '>';
                if (single && options.closingSingleTag === 'tag') html += '</' + tag + '>';
            }
        }
        onContentStart?.(current, html.length);
        const start = html.length;
        emitNodes(children, atEnd);
        const original = noscriptSource.get(current);
        if (original !== undefined && noscriptEnd.test(html.slice(start))) {
            html = html.slice(0, start) + original;
        }
        // HTML plaintext consumes all remaining source, including apparent
        // end tags for itself and its ancestors. Never synthesize them again.
        if (atEnd && !options.xmlMode && namespaceOf(current) === 'html' && asciiLowercase(tag) === 'plaintext') {
            inPlaintext = true;
        }
        if (!inPlaintext && !single && !serialization?.selfClosing && !serialization?.omitEndTag) {
            html += '</' + tag + '>';
        }
    }

    function emitNodes(nodes: HtmlNode[], atEnd: boolean) {
        for (let i = 0; i < nodes.length; i++) emit(nodes[i], atEnd && i === nodes.length - 1);
    }

    let inPlaintext = false;
    if (Array.isArray(node)) emitNodes(node, true);
    else emit(node, true);
    return html;
}
