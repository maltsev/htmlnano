import type { HtmlCdata, HtmlComment, HtmlDoctype, HtmlText } from './types.js';

type ClosingStyle = 'default' | 'slash' | 'tag';

export interface RenderOptions {
    singleTags?: (string | RegExp)[];
    closingSingleTag?: ClosingStyle | 'closeAs';
    quoteAllAttributes?: boolean;
    replaceQuote?: boolean;
    /** 0 selects automatically, 1 uses single quotes, 2 uses double quotes. */
    quoteStyle?: 0 | 1 | 2;
}

type Attributes = Record<string, string | number | boolean | null | void>;

// Minifier passes can leave fragments, tagless wrappers and deleted nodes.
type RenderNode = HtmlText | HtmlComment | HtmlDoctype | HtmlCdata | string | number | false | null | undefined | RenderNode[] | {
    type?: 'element';
    tag?: string | boolean | void;
    attrs?: Attributes | void;
    content?: RenderNode;
    closeAs?: ClosingStyle;
};

const voidTags = new Set([
    'area', 'base', 'br', 'col', 'command', 'embed', 'hr', 'img', 'input',
    'keygen', 'link', 'menuitem', 'meta', 'param', 'source', 'track', 'wbr'
]);

function isSingleTag(tag: string, extra: RenderOptions['singleTags']): boolean {
    const name = tag.toLowerCase();
    if (voidTags.has(name)) return true;
    return extra?.some((pattern) => {
        if (typeof pattern === 'string') return pattern.toLowerCase() === name;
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

function renderAttributes(attrs: Attributes, options: RenderOptions): string {
    let html = '';
    for (const [name, value] of Object.entries(attrs)) {
        if (value === true) {
            html += ` ${name}`;
            continue;
        }
        if (typeof value !== 'string' && typeof value !== 'number') continue;

        const json = typeof value === 'string' && useJsonQuotes(value);
        if (!json && typeof value === 'string' && options.quoteAllAttributes === false && !/[\t\n\f\r "'`=<>]/.test(value)) {
            html += value ? ` ${name}=${value}` : ` ${name}`;
            continue;
        }

        let text = String(value);
        if (!json && options.replaceQuote !== false) text = text.replace(/"/g, '&quot;');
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
export function render(node?: RenderNode, options: RenderOptions = {}): string {
    if (node == null || node === false) return '';
    if (typeof node === 'string') return node;
    if (typeof node === 'number') return Number.isNaN(node) ? '' : String(node);
    if (Array.isArray(node)) {
        let html = '';
        for (const child of node) html += render(child, options);
        return html;
    }
    switch (node.type) {
        case 'text':
        case 'comment':
        case 'doctype':
        case 'cdata':
            return node.value;
        case 'element':
        case undefined:
            break;
    }
    if (node.tag === false) return render(node.content, options);

    const tag = typeof node.tag === 'string' ? node.tag : 'div';
    const start = '<' + tag + (node.attrs ? renderAttributes(node.attrs, options) : '');
    const content = render(node.content, options);
    const closing = options.closingSingleTag === 'closeAs' ? node.closeAs : options.closingSingleTag;

    // Single tags can still carry trailing content. Optional end tags also
    // use closeAs, but only when the caller opts into per-node closing styles.
    if (isSingleTag(tag, options.singleTags) || (options.closingSingleTag === 'closeAs' && closing)) {
        if (closing === 'slash') return start + ' />' + content;
        if (closing === 'tag') return start + '></' + tag + '>' + content;
        return start + '>' + content;
    }
    return start + '>' + content + '</' + tag + '>';
}
