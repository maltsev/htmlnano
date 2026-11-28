import { html, parse } from 'parse5';
import type { DefaultTreeAdapterTypes } from 'parse5';
import type PostHTML from 'posthtml';
import { getTagName } from '../../helpers.js';
import type { PostHTMLNodeLike, PostHTMLTreeLike } from '../../types.js';

type ForeignCandidate = PostHTML.Node & { closeAs?: 'slash' };

// PostHTML's parser ignores self-closing slashes on these integration points
// and their descendants, unless it enters another SVG or MathML root.
const postHtmlIntegrationPoints = new Set([
    'annotation-xml', 'desc', 'foreignobject', 'mi', 'mn', 'mo', 'ms', 'mtext', 'title'
]);

const marker = '<!--htmlnano:empty-foreign-element-->';

function collectCandidates(nodes: PostHTMLNodeLike[], inForeignContent: boolean, candidates: Set<ForeignCandidate>) {
    for (const node of nodes) {
        if (Array.isArray(node)) {
            collectCandidates(node, inForeignContent, candidates);
            continue;
        }
        if (!node || typeof node !== 'object') continue;

        const tag = getTagName(node);
        const foreignContent = tag === 'svg' || tag === 'math'
            || inForeignContent && !postHtmlIntegrationPoints.has(tag);

        const { content } = node;
        if (Array.isArray(content) && content.some(child => child !== '')) {
            collectCandidates(content, foreignContent, candidates);
        } else if ((!content || Array.isArray(content)) && tag && foreignContent && !(node as ForeignCandidate).closeAs) {
            candidates.add(node);
        }
    }
}

/** Render a copy because posthtml-render normalizes content in place. */
function markCandidates(nodes: PostHTMLNodeLike[], candidates: Set<ForeignCandidate>): PostHTMLNodeLike[] {
    return nodes.map((node) => {
        if (Array.isArray(node)) return markCandidates(node, candidates) as unknown as PostHTMLNodeLike;
        if (!node || typeof node !== 'object') return node;
        if (candidates.has(node)) return { ...node, content: [marker] };
        const { content } = node;
        return { ...node, content: Array.isArray(content) ? markCandidates(content, candidates) : content };
    });
}

function emptyForeignOffsets(markup: string, scriptingEnabled: boolean): Set<number> {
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

export function selfCloseForeignElements(tree: PostHTMLTreeLike) {
    const options = tree.options;
    if (!options || options.xmlMode || options.render || options.singleTags
        || (options.closingSingleTag !== undefined && options.closingSingleTag !== 'closeAs')) return;

    const candidates = new Set<ForeignCandidate>();
    collectCandidates(tree, false, candidates);
    if (!candidates.size) return;

    // Record where the renderer puts each candidate's content, then parse the
    // exact markup with the markers removed. A PostHTML ancestor alone can't
    // establish namespace after an integration point, breakout or ignored tag.
    const markedTree = markCandidates(tree, candidates) as PostHTMLTreeLike;
    const parts = tree.render(markedTree, options).split(marker);
    if (parts.length !== candidates.size + 1) return;

    const markup = parts.join('');
    const offsets = emptyForeignOffsets(markup, true);
    const noScriptOffsets = /<noscript[\s/>]/i.test(markup) ? emptyForeignOffsets(markup, false) : offsets;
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
