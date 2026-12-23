import type { HtmlElement, HtmlNode, HtmlTree } from '../../types.js';
import type { DefaultTreeAdapterTypes } from 'parse5';
import { getTagName } from '../../helpers.js';

type ForeignCandidate = HtmlElement & { closeAs?: 'slash' };

// The parser ignores self-closing slashes on these integration points
// and their descendants, unless it enters another SVG or MathML root.
const htmlIntegrationPoints = new Set([
    'annotation-xml', 'desc', 'foreignobject', 'mi', 'mn', 'mo', 'ms', 'mtext', 'title'
]);

const marker = '<!--htmlnano:empty-foreign-element-->';

function collectCandidates(nodes: HtmlNode[], inForeignContent: boolean, candidates: Set<ForeignCandidate>) {
    for (const node of nodes) {
        if (node.type !== 'element') continue;

        const tag = getTagName(node);
        const foreignContent = tag === 'svg' || tag === 'math'
            || inForeignContent && !htmlIntegrationPoints.has(tag);

        const { content } = node;
        if (content?.some(child => child.type !== 'text' || child.value !== '')) {
            collectCandidates(content, foreignContent, candidates);
        } else if (tag && foreignContent && !(node as ForeignCandidate).closeAs) {
            candidates.add(node);
        }
    }
}

/** Place markers on a copy so the original content stays intact. */
function markCandidates(nodes: HtmlNode[], candidates: Set<ForeignCandidate>): HtmlNode[] {
    return nodes.map((node) => {
        if (node.type !== 'element') return node;
        if (candidates.has(node)) return { ...node, content: [{ type: 'comment', value: marker }] };
        const { content } = node;
        return { ...node, content: content && markCandidates(content, candidates) };
    });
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

export async function selfCloseForeignElements(tree: HtmlTree) {
    const options = tree.options;
    if (!options || options.xmlMode || options.singleTags
        || (options.closingSingleTag !== undefined && options.closingSingleTag !== 'closeAs')) return;

    const candidates = new Set<ForeignCandidate>();
    collectCandidates(tree, false, candidates);
    if (!candidates.size) return;

    // Record where the renderer puts each candidate's content, then parse the
    // exact markup with the markers removed. An ancestor in the parsed tree alone can't
    // establish namespace after an integration point, breakout or ignored tag.
    const markedTree = markCandidates(tree, candidates) as HtmlTree;
    const parts = tree.render(markedTree, options).split(marker);
    if (parts.length !== candidates.size + 1) return;

    const markup = parts.join('');
    const parse5 = await import('parse5');
    const offsets = emptyForeignOffsets(markup, true, parse5);
    const noScriptOffsets = /<noscript[\s/>]/i.test(markup) ? emptyForeignOffsets(markup, false, parse5) : offsets;
    let offset = 0;
    let index = 0;
    for (const node of candidates) {
        offset += parts[index++].length;
        if (offsets.has(offset) && noScriptOffsets.has(offset)) {
            // The renderer emits " />", keeping the slash out of an unquoted value.
            node.closeAs = 'slash';
            options.closingSingleTag = 'closeAs';
        }
    }
}
