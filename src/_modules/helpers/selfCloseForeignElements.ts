import { render } from '../../render.js';
import type { HtmlElementNode, HtmlNode, HtmlTree, ProcessingContext } from '../../types.js';
import type { DefaultTreeAdapterTypes } from 'parse5';
import { asciiLowercase } from '../../names.js';

// The parser ignores self-closing slashes on these integration points
// and their descendants, unless it enters another SVG or MathML root.
const htmlIntegrationPoints = new Set([
    'annotation-xml', 'desc', 'foreignobject', 'mi', 'mn', 'mo', 'ms', 'mtext', 'title'
]);

function collectCandidates(nodes: HtmlNode[], inForeignContent: boolean, candidates: Map<HtmlElementNode, number | undefined>) {
    for (const node of nodes) {
        if (node.type !== 'element') continue;

        const tag = asciiLowercase(node.tag);
        const foreignContent = tag === 'svg' || tag === 'math'
            || inForeignContent && !htmlIntegrationPoints.has(tag);

        const { children } = node;
        if (children.some(child => child.type !== 'text' || child.value !== '')) {
            collectCandidates(children, foreignContent, candidates);
        } else if (tag && foreignContent && !node.serialization) {
            candidates.set(node, undefined);
        }
    }
}

function emptyForeignOffsets(markup: string, scriptingEnabled: boolean, { html, parse }: typeof import('parse5')): Set<number> {
    const offsets = new Set<number>();
    const document = parse(markup, { sourceCodeLocationInfo: true, scriptingEnabled });
    const stack: DefaultTreeAdapterTypes.Node[] = [...document.childNodes];
    for (const node of stack) {
        if ('childNodes' in node) {
            for (const child of node.childNodes) stack.push(child);
        }
        if ('content' in node) stack.push(node.content);
        if (!('namespaceURI' in node) || (node.namespaceURI !== html.NS.SVG && node.namespaceURI !== html.NS.MATHML)) continue;

        const { startTag, endTag } = node.sourceCodeLocation ?? {};
        if (startTag && endTag && startTag.endOffset === endTag.startOffset && node.childNodes.length === 0) {
            offsets.add(startTag.endOffset);
        }
    }
    return offsets;
}

export async function selfCloseForeignElements(tree: HtmlTree, { parserOptions, renderOptions }: ProcessingContext) {
    if (parserOptions.xmlMode || renderOptions.singleTags) return;

    const candidates = new Map<HtmlElementNode, number | undefined>();
    collectCandidates(tree, false, candidates);
    if (!candidates.size) return;

    // Validate the exact output. An ancestor alone cannot establish namespace
    // after an integration point, breakout or ignored tag.
    const markup = render(tree, renderOptions, (node, offset) => {
        if (!candidates.has(node)) return;
        // A shared node can appear in more than one namespace.
        if (candidates.get(node) !== undefined) candidates.delete(node);
        else candidates.set(node, offset);
    });
    const parse5 = await import('parse5');
    const offsets = emptyForeignOffsets(markup, true, parse5);
    const noScriptOffsets = /<noscript[\s/>]/i.test(markup) ? emptyForeignOffsets(markup, false, parse5) : offsets;
    for (const [node, offset] of candidates) {
        if (offset !== undefined && offsets.has(offset) && noScriptOffsets.has(offset)) {
            node.serialization = { selfClosing: true };
        }
    }
}
