import { Parser } from 'htmlparser2';
import type { ParserOptions as HtmlParserOptions } from 'htmlparser2';
import type { HtmlElement, HtmlNode, SourcePosition } from './types.js';

export interface ParserOptions extends HtmlParserOptions {
    directives?: { name: string | RegExp; start: string; end: string }[];
    sourceLocations?: boolean;
    recognizeNoValueAttribute?: boolean;
}

// Events arrive in source order. Only scan for line breaks when locations are requested.
function trackPositions(html: string) {
    let offset = 0;
    let line = 1;
    let lineStart = 0;
    return function position(index: number): SourcePosition {
        while (offset < index) {
            if (html[offset++] === '\n') {
                line++;
                lineStart = offset;
            }
        }
        return { line, column: index - lineStart + 1 };
    };
}

/** Build the minifier's tree directly, preserving source spelling by default. */
export function parser(html: string, options: ParserOptions = {}): HtmlNode[] {
    const root: HtmlNode[] = [];
    const stack: HtmlElement[] = [];
    const attributes = new Map<string, string | true>();
    const position = options.sourceLocations ? trackPositions(html) : undefined;
    let lastOpenEnd = 0;
    let inCdata = false;
    const directives = options.directives?.map(({ name, start, end }) => ({
        name: typeof name === 'string' ? name.toLowerCase() : new RegExp(name.source, 'i'),
        start,
        end
    }));

    function children(): HtmlNode[] {
        const parent = stack[stack.length - 1];
        if (!parent) return root;
        return parent.content ??= [];
    }

    const reader = new Parser({
        onattribute(name, value, quote) {
            // First occurrence wins, including for attributes without a value.
            if (attributes.has(name)) return;
            attributes.set(name, options.recognizeNoValueAttribute && quote === undefined
                ? true
                : value.replace(/&quot;/g, '"'));
        },
        onopentag(tag) {
            const node: HtmlElement = { type: 'element', tag };
            if (attributes.size) {
                node.attrs = Object.fromEntries(attributes);
                attributes.clear();
            }
            if (position) {
                lastOpenEnd = reader.endIndex;
                node.location = { start: position(reader.startIndex), end: position(reader.endIndex) };
            }
            children().push(node);
            stack.push(node);
        },
        onclosetag(_tag, implied) {
            const node = stack.pop();
            if (!position || !node?.location) return;
            // Void and self-closing tags close at their own opening token.
            // Other implied closes end just before the next token or at EOF.
            if (!implied) node.location.end = position(reader.endIndex);
            else if (reader.startIndex > lastOpenEnd) node.location.end = position(reader.startIndex - 1);
        },
        oncdatastart() {
            inCdata = true;
        },
        oncdataend() {
            inCdata = false;
        },
        ontext(text) {
            const nodes = children();
            if (inCdata) {
                nodes.push({ type: 'cdata', value: `<![CDATA[${text}]]>` });
                return;
            }
            const last = nodes[nodes.length - 1];
            // Entity decoding can split a single text run across callbacks.
            if (last?.type === 'text') {
                last.value += text;
            } else {
                nodes.push({ type: 'text', value: text });
            }
        },
        oncomment(text) {
            children().push({ type: 'comment', value: `<!--${text}-->` });
        },
        onprocessinginstruction(name, data) {
            const key = name.toLowerCase();
            if (key === '!doctype') {
                children().push({ type: 'doctype', value: `<${data}>` });
                return;
            }
            const directive = directives?.find(({ name }) => typeof name === 'string' ? name === key : name.test(key));
            if (directive) children().push({ type: 'text', value: directive.start + data + directive.end });
        }
    }, {
        lowerCaseTags: false,
        lowerCaseAttributeNames: false,
        decodeEntities: false,
        ...options
    });
    reader.end(html);
    return root;
}
