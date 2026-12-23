import { asciiLowercase, namespaceOf } from './names.js';
import type { HtmlAttributes, HtmlNode, HtmlElement } from './types.js';

export interface RenderOptions {
    singleTags?: (string | RegExp)[];
    closingSingleTag?: 'default' | 'slash' | 'tag';
    quoteAllAttributes?: boolean;
    replaceQuote?: boolean;
    /** 0 selects automatically, 1 uses single quotes, 2 uses double quotes. */
    quoteStyle?: 0 | 1 | 2;
}

const voidTags = new Set([
    'area', 'base', 'br', 'col', 'command', 'embed', 'hr', 'img', 'input',
    'keygen', 'link', 'menuitem', 'meta', 'param', 'source', 'track', 'wbr'
]);

function isSingleTag(node: HtmlElement, options: RenderOptions): boolean {
    const tag = node.tag;
    const html = namespaceOf(node) === 'html';
    const name = html ? asciiLowercase(tag) : tag;
    if (voidTags.has(name) && (html || (!node.children.length && options.closingSingleTag === 'slash'))) return true;
    return options.singleTags?.some((pattern) => {
        if (typeof pattern === 'string') return (html ? asciiLowercase(pattern) : pattern) === name;
        // A global or sticky expression would otherwise mutate the caller's lastIndex.
        return pattern.global || pattern.sticky ? new RegExp(pattern).test(tag) : pattern.test(tag);
    }) ?? false;
}

// Preserve the legacy single-quote heuristic for objects and arrays of objects.
// Plain arrays (e.g. [1,2]) follow the ordinary attribute quoting rules.
function useJsonQuotes(value: string): boolean {
    if (!value.includes('"')) return false;
    let compact = value.replace(/\s/g, '');
    while (compact.startsWith('[') && compact.endsWith(']')) {
        compact = compact.slice(1, -1);
    }
    return compact.startsWith('{') && compact.endsWith('}') && compact.lastIndexOf('":') > compact.indexOf('"');
}

/** Whether literal double quotes can survive serialization inside this value. */
export function keepsDoubleQuotes(value: string, options: RenderOptions, json = useJsonQuotes(value)): boolean {
    return json || (options.replaceQuote === false && (options.quoteStyle === 0 || options.quoteStyle === 1));
}

function renderAttributes(attrs: HtmlAttributes, options: RenderOptions): string {
    let html = '';
    for (const [name, value] of Object.entries(attrs)) {
        if (value === true) {
            html += ` ${name}`;
            continue;
        }

        const json = useJsonQuotes(value);
        if (!json && options.quoteAllAttributes === false && !/[\t\n\f\r "'`=<>]/.test(value)) {
            html += value ? ` ${name}=${value}` : ` ${name}`;
            continue;
        }

        // Even with replacement disabled, the active delimiter must be escaped.
        const text = keepsDoubleQuotes(value, options, json) ? value : value.replace(/"/g, '&quot;');
        const single = json || options.quoteStyle === 1 || (options.quoteStyle === 0 && text.includes('"'));
        if (single) {
            html += ` ${name}='${text.replace(/'/g, '&#39;')}'`;
        } else {
            html += ` ${name}="${text}"`;
        }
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

    function emit(current: HtmlNode): void {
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
            html += '<' + tag + renderAttributes(attrs, options);
            // Separate the slash from any unquoted final attribute.
            if (serialization?.selfClosing || (single && options.closingSingleTag === 'slash')) {
                html += ' />';
            } else {
                html += '>';
                if (single && options.closingSingleTag === 'tag') html += '</' + tag + '>';
            }
        }
        onContentStart?.(current, html.length);
        for (const child of children) emit(child);
        if (!single && !serialization?.selfClosing && !serialization?.omitEndTag) {
            html += '</' + tag + '>';
        }
    }

    if (Array.isArray(node)) {
        for (const child of node) emit(child);
    } else {
        emit(node);
    }
    return html;
}
