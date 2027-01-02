import { noscriptEnd, noscriptSource } from './noscript.js';
import { voidElements } from './htmlElements.js';
import { decodeAttribute } from './entities.js';
import { escapeTextBoundary } from './_modules/helpers/escapeTextBoundary.js';
import { asciiLowercase, namespaceOf, setNames } from './names.js';
import { walkElements } from './tree.js';
import { Parser, Tokenizer } from 'htmlparser2';
import type { Handler, ParserOptions as HtmlParserOptions } from 'htmlparser2';
import type { HtmlElement, HtmlNode, Namespace, SourcePosition } from './types.js';

export interface ParserOptions extends HtmlParserOptions {
    /** @deprecated Ignored. The tree always stores source-encoded values. */
    decodeEntities?: boolean;
    directives?: { name: string | RegExp; start: string; end: string }[];
    sourceLocations?: boolean;
}

const svgIntegration = new Set(['foreignobject', 'desc', 'title']);
const mathText = new Set(['mi', 'mo', 'mn', 'ms', 'mtext']);

function elementNamespace(name: string, parent: HtmlElement | null, options: ParserOptions): Namespace {
    if (options.xmlMode) return 'xml';
    const tag = asciiLowercase(name);
    if (parent) {
        const namespace = namespaceOf(parent);
        const parentTag = asciiLowercase(parent.tag);
        if (namespace === 'svg' && !svgIntegration.has(parentTag)) return 'svg';
        if (namespace === 'math') {
            if (parentTag === 'annotation-xml') {
                if (tag === 'svg') return 'svg';
                const encoding = Object.entries(parent.attrs).find(([key]) => asciiLowercase(key) === 'encoding')?.[1];
                if (typeof encoding !== 'string'
                    || !/^(?:text\/html|application\/xhtml\+xml)$/i.test(decodeAttribute(encoding))) return 'math';
            } else if (!mathText.has(parentTag) || tag === 'mglyph' || tag === 'malignmark') {
                return 'math';
            }
        }
    }
    return tag === 'svg' || tag === 'math' ? tag : 'html';
}

// Both entry points preserve source spelling by default. HTML comparisons
// fold ASCII only, and later duplicates must disappear before any edits.
function prepareElement(node: HtmlElement, parent: HtmlElement | null, options: ParserOptions) {
    setNames(node, elementNamespace(node.tag, parent, options), options.lowerCaseTags, options.lowerCaseAttributeNames);
}

export function prepareTree(tree: HtmlNode[], options: ParserOptions): HtmlNode[] {
    walkElements(tree, (node, parent) => {
        // Tag omissions and self-closing syntax depend on the previous tree shape.
        if (node.serialization) delete node.serialization;
        prepareElement(node, parent, options);
    });
    return tree;
}

// Events arrive in source order. Only scan for line breaks when locations are requested.
function trackPositions(html: string) {
    let offset = 0;
    let line = 1;
    let lineStart = 0;
    return function position(index: number): SourcePosition {
        while (offset < index) {
            const char = html[offset++];
            if (char === '\n' || (char === '\r' && html[offset] !== '\n')) {
                line++;
                lineStart = offset;
            }
        }
        return { line, column: index - lineStart + 1 };
    };
}

// The parser keeps the original source for all slices. Feed only the
// tokenizer a same-length bogus declaration in HTML so it stops at the
// first >. Splitting before the marker lets preceding tags set the namespace.
function htmlTokenizer(elements: HtmlElement[]) {
    return class extends Tokenizer {
        override write(chunk: string) {
            let offset = 0;
            for (const match of chunk.matchAll(/<!\[CDATA\[/g)) {
                const start = match.index;
                if (start > offset) super.write(chunk.slice(offset, start));
                super.write(elements[elements.length - 1]?.namespace ? '<![CDATA[' : '<![cDATA[');
                offset = start + match[0].length;
            }
            if (offset < chunk.length) super.write(chunk.slice(offset));
        }
    };
}

// htmlparser2 checks the context of the children for a slash. An SVG
// <title/> itself is foreign even though it accepts HTML children.
class NamespaceParser extends Parser {
    sawHeadEnd = false;

    constructor(
        handler: Partial<Handler>,
        private readonly settings: ParserOptions,
        private readonly html: string,
        private readonly elements: HtmlElement[],
        private readonly openingNamespace: () => Namespace | undefined
    ) {
        super(handler, {
            ...settings,
            Tokenizer: settings.Tokenizer ?? (!settings.xmlMode && !settings.recognizeCDATA && html.includes('<![CDATA[')
                ? htmlTokenizer(elements)
                : Tokenizer),
            recognizeCDATA: true,
            decodeEntities: false,
            lowerCaseTags: !settings.xmlMode,
            lowerCaseAttributeNames: false
        });
    }

    override onopentagname(start: number, endIndex: number) {
        // After whitespace in an end tag, htmlparser2's startIndex can still
        // point inside that tag. Anchor the opening token to its actual name.
        this.startIndex = start - 1;
        super.onopentagname(start, endIndex);
    }

    override onclosetag(start: number, endIndex: number) {
        // An HTML child at an integration point can keep a foreign end
        // tag out of scope. Do not pop the HTML subtree in that case.
        const stack = this.elements;
        if (!this.settings.xmlMode && !stack[stack.length - 1]?.namespace) {
            const name = asciiLowercase(this.html.slice(start, endIndex));
            if (name === 'head') this.sawHeadEnd = true;
            if (
                svgIntegration.has(name)
                || mathText.has(name)
                || name === 'annotation-xml'
                || name === 'svg'
                || name === 'math'
            ) {
                for (let i = stack.length - 1; i >= 0; i--) {
                    if (asciiLowercase(stack[i].tag) !== name) continue;
                    if (stack[i].namespace) {
                        this.startIndex = endIndex + 1;
                        return;
                    }
                    break;
                }
            }
        }
        super.onclosetag(start, endIndex);
    }

    protected override isVoidElement(name: string) {
        return !this.settings.xmlMode && voidElements.has(name);
    }

    override isInForeignContext() {
        const namespace = this.openingNamespace();
        return namespace ? namespace !== 'html' : super.isInForeignContext();
    }
}

/** Build the minifier's tree directly, preserving source spelling by default. */
export function parse(html: string, options: ParserOptions = {}): HtmlNode[] {
    const root: HtmlNode[] = [];
    const stack: HtmlElement[] = [];
    const attributes = new Map<string, string | true>();
    const position = options.sourceLocations ? trackPositions(html) : undefined;
    let lastOpenEnd = 0;
    let textEnd = 0;
    let sourceTag = '';
    let inCdata = false;
    let noscriptStart = -1;
    let ambiguousNoscript = false;
    let ambiguousHead = false;
    const directives = options.directives?.map(({ name, start, end }) => ({
        name: typeof name === 'string' ? name.toLowerCase() : new RegExp(name.source, 'i'),
        start,
        end
    }));

    function children(): HtmlNode[] {
        const parent = stack[stack.length - 1];
        if (!parent) return root;
        return parent.children;
    }

    function processInstruction(name: string, data: string) {
        const key = name.toLowerCase();
        if (key === '!doctype') {
            children().push({ type: 'doctype', value: `<${data}>` });
            return;
        }
        const directive = directives?.find(({ name }) => typeof name === 'string' ? name === key : name.test(key));
        if (directive) children().push({ type: 'raw', value: directive.start + data + directive.end });
    }

    const reader = new NamespaceParser({
        onopentagname() {
            // An ignored nested form emits attributes without an onopentag.
            // Start each accepted tag with its own attributes.
            attributes.clear();
            // Let htmlparser2 match end tags, implied closes and voids without
            // regard to HTML case. Keep the token itself for serialization.
            if (!options.xmlMode) sourceTag = html.slice(reader.startIndex + 1, reader.endIndex);
        },
        onattribute(name, value, quote) {
            // First occurrence wins, including for attributes without a value.
            if (attributes.has(name)) return;
            attributes.set(name, quote === undefined ? true : value);
        },
        onopentag(tag, _attrs, implied) {
            if (!implied && !options.xmlMode) tag = sourceTag;
            sourceTag = '';
            const attrs = attributes.size ? Object.fromEntries(attributes) : {};
            const node: HtmlElement = { type: 'element', tag, attrs, children: [] };
            prepareElement(node, stack[stack.length - 1] ?? null, options);
            // A stray </head> can close an implicit head. Dropping it would
            // make a subsequent head (including its handlers) take effect.
            if (reader.sawHeadEnd && !node.namespace && asciiLowercase(tag) === 'head') ambiguousHead = true;
            if (!node.namespace && asciiLowercase(tag) === 'noscript') {
                if (noscriptStart !== -1) ambiguousNoscript = true;
                noscriptStart = reader.endIndex + 1;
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
            if (noscriptStart !== -1 && node && !node.namespace && asciiLowercase(node.tag) === 'noscript') {
                // htmlparser2 reports the delimiter immediately after the name.
                const end = reader.endIndex - '</noscript'.length;
                const content = html.slice(noscriptStart, end);
                if (implied || end < noscriptStart || asciiLowercase(html.slice(end, reader.endIndex)) !== '</noscript'
                    || noscriptEnd.test(content)) {
                    ambiguousNoscript = true;
                } else {
                    noscriptSource.set(node, content);
                }
                noscriptStart = -1;
            }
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
                const parent = stack[stack.length - 1];
                if (!options.xmlMode && !options.recognizeCDATA && !parent?.namespace) {
                    nodes.push({ type: 'comment', value: `[CDATA[${text}]]` });
                    return;
                }
                text = `<![CDATA[${text}]]>`;
                // Keep SVG code and its CDATA wrappers together for the text minifiers.
                if (parent?.namespace !== 'svg' || (parent.tag !== 'script' && parent.tag !== 'style')) {
                    nodes.push({ type: 'cdata', value: text });
                    return;
                }
            }
            const last = nodes[nodes.length - 1];
            const end = reader.endIndex + 1;
            if (last?.type === 'text') {
                // With decoding disabled, a gap between text spans means
                // markup was discarded. Keep the two spans lexically separate.
                if (end - text.length > textEnd) last.value = escapeTextBoundary(last.value);
                last.value += text;
            } else {
                nodes.push({ type: 'text', value: text });
            }
            textEnd = end;
        },
        oncomment(text) {
            // In HTML mode htmlparser2 reports processing instructions and
            // unknown declarations as comments. Keep actual comments distinct.
            const start = reader.startIndex;
            if (!options.xmlMode && html.startsWith('<![CDATA[', start)) {
                children().push({ type: 'comment', value: text });
                return;
            }
            if (!options.xmlMode && (html.startsWith('<?', start)
                || (html.startsWith('<!', start) && !html.startsWith('<!--', start)))) {
                if (!directives?.length) return;
                const data = html.slice(start + 1, reader.endIndex);
                processInstruction(data.split(/[\s/]/, 1)[0], data);
                return;
            }
            children().push({ type: 'comment', value: text });
        },
        onprocessinginstruction: processInstruction
    }, options, html, stack, () => sourceTag ? elementNamespace(sourceTag, stack[stack.length - 1], options) : undefined);
    reader.end(html);
    // A different closing boundary can change the interpretation of
    // everything that follows. Preserve the input in that case.
    if (ambiguousNoscript || ambiguousHead) return [{ type: 'raw', value: html }];
    return root;
}
