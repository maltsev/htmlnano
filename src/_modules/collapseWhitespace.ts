import type { HtmlElementNode, HtmlnanoModule, HtmlnanoOptions, HtmlNode, HtmlTree } from '../types.js';
import { decodeHTMLAttribute } from 'entities';
import { getTagName, isComment } from '../helpers';

const noWhitespaceCollapseElements = new Set([
    'script',
    'style',
    'pre',
    'listing',
    'plaintext',
    'xmp',
    'textarea',
    'template'
]);

// These elements do not create a rendered whitespace boundary by default.
// https://html.spec.whatwg.org/multipage/rendering.html#hidden-elements
const nonRenderingElements = new Set([
    'area', 'base', 'basefont', 'datalist', 'head', 'link', 'meta',
    'noembed', 'noframes', 'param', 'script', 'style', 'template', 'title'
]);

const noTrimWhitespacesArroundElements = new Set([
    // non-empty tags that will maintain whitespace around them
    'a', 'abbr', 'acronym', 'b', 'bdi', 'bdo', 'big', 'button', 'cite', 'code', 'del', 'dfn', 'em', 'font', 'i', 'ins', 'kbd', 'label', 'mark', 'math', 'nobr', 'object', 'q', 'rp', 'rt', 'rtc', 'ruby', 's', 'samp', 'select', 'small', 'span', 'strike', 'strong', 'sub', 'sup', 'svg', 'textarea', 'time', 'tt', 'u', 'var',
    'audio', 'canvas', 'data', 'iframe', 'meter', 'output', 'picture', 'progress', 'slot', 'video',
    // self-closing tags that will maintain whitespace around them
    'comment', 'embed', 'img', 'input', 'wbr'
]);

const noTrimWhitespacesInsideElements = new Set([
    // non-empty tags that will maintain whitespace within them
    'a', 'abbr', 'acronym', 'b', 'bdi', 'bdo', 'big', 'cite', 'code', 'del', 'dfn', 'em', 'font', 'i', 'ins', 'kbd', 'label', 'mark', 'nobr', 'q', 'rp', 'rt', 'rtc', 'ruby', 's', 'samp', 'small', 'span', 'strike', 'strong', 'sub', 'sup', 'time', 'tt', 'u', 'var',
    'data', 'output', 'picture', 'slot'
]);

/*
 * Matches an inline `white-space` declaration whose value preserves whitespace.
 * The property name is anchored with (^|;|\s) so that e.g. `white-space-collapse`
 * is NOT matched. `pre-line` collapses spaces but preserves newlines; we treat it
 * as fully protected here as the conservative choice (keep whitespace we could have
 * collapsed rather than risk breaking layout).
 */
const whitespacePreservingStylePattern = /(?:^|;|\s)white-space\s*:\s*(?:pre|pre-wrap|pre-line|break-spaces)/i;

// See https://infra.spec.whatwg.org/#strip-and-collapse-ascii-whitespace and https://infra.spec.whatwg.org/#ascii-whitespace
// Non-ASCII whitespace is text content, including at element boundaries.
const startsWithWhitespacePattern = /^[\t\n\f\r ]+/;
const endsWithWhitespacePattern = /[\t\n\f\r ]+$/;
const edgeWhitespacePattern = /^[\t\n\f\r ]+|[\t\n\f\r ]+$/g;
const multipleWhitespacePattern = /[\t\n\f\r ]+/g;
const NONE = '';
const SINGLE_SPACE = ' ';
const validOptions = ['all', 'aggressive', 'conservative'];

type CollapseType = 'all' | 'aggressive' | 'conservative';
interface ParentInfo {
    node: HtmlElementNode;
    prevNode: HtmlNode | undefined;
    nextNode: HtmlNode | undefined;
    /**
     * 'all' only: whether whitespace at the very start / end of this node's
     * content is rendered as a space separating two pieces of inline content.
     * `undefined` at the top level, where there is no parent element.
     */
    spaceBefore?: boolean;
    spaceAfter?: boolean;
}

/** Collapses redundant whitespaces */
function collapseWhitespace(tree: HtmlTree, options: HtmlnanoOptions, collapseType: CollapseType, parent?: ParentInfo): HtmlTree;
function collapseWhitespace(tree: HtmlNode[], options: HtmlnanoOptions, collapseType: CollapseType, parent?: ParentInfo): HtmlNode[];
function collapseWhitespace(tree: HtmlTree | HtmlNode[], options: HtmlnanoOptions, collapseType: CollapseType, parent?: ParentInfo) {
    collapseType = validOptions.includes(collapseType) ? collapseType : 'conservative';
    tree.forEach((node, index) => {
        if (node.type === 'text') {
            if (collapseType === 'all') {
                node.value = collapseAllWhitespaces(node.value, tree, index, parent);
            } else {
                const parentNodeTag = getTagName(parent?.node) || undefined;
                const isTopLevel = parentNodeTag == null || parentNodeTag === 'html' || parentNodeTag === 'head';
                const shouldTrim = (
                    isTopLevel
                    /*
                     * When collapseType is set to 'aggressive', and the tag is not inside 'noTrimWhitespacesInsideElements'.
                     * the first & last space inside the tag will be trimmed
                     */
                    || collapseType === 'aggressive'
                );

                node.value = collapseRedundantWhitespaces(node.value, collapseType, shouldTrim, parent,
                    getAdjacentNode(tree, index, -1), getAdjacentNode(tree, index, 1));
            }
        } else if (node.type === 'element' && node.tag) {
            const tag = getTagName(node);
            const isAllowCollapseWhitespace = !noWhitespaceCollapseElements.has(tag)
                && !hasWhitespacePreservingStyle(node);
            if (isAllowCollapseWhitespace && node.children.length) {
                /*
                 * Whitespace at the edges of an element's content is only rendered
                 * when the element itself is inline: a block box drops it. So the
                 * boundaries the children inherit are the element's own ones,
                 * closed off as soon as a non-inline element is reached.
                 */
                const isInlineContent = collapseType === 'all' && hasInlineContent(node);

                node.children = collapseWhitespace(node.children, options, collapseType, {
                    node,
                    prevNode: getAdjacentNode(tree, index, -1),
                    nextNode: getAdjacentNode(tree, index, 1),
                    spaceBefore: isInlineContent && isRenderedSpaceBefore(tree, index, parent),
                    spaceAfter: isInlineContent && isRenderedSpaceAfter(tree, index, parent)
                });
            }
        }
    });

    return tree;
}

function collapseRedundantWhitespaces(
    text: string, collapseType: CollapseType, shouldTrim = false, parent: ParentInfo | undefined,
    prevNode: HtmlNode | undefined, nextNode: HtmlNode | undefined
) {
    if (!text || text.length === 0) {
        return NONE;
    }

    text = text.replace(multipleWhitespacePattern, SINGLE_SPACE);

    if (shouldTrim) {
        // top level, trim all ('all' is handled by collapseAllWhitespaces)
        if (collapseType === 'conservative') {
            return text.replace(edgeWhitespacePattern, NONE);
        }

        if (
            collapseType === 'aggressive'
            && text.replace(edgeWhitespacePattern, NONE).length === 0
            && (isTrimmableAroundNode(prevNode) || prevNode == null)
            && (isTrimmableAroundNode(nextNode) || nextNode == null)
            && !(isComment(prevNode) && isComment(nextNode))
        ) {
            return NONE;
        }

        if (
            typeof parent !== 'object'
            || !parent?.node.tag
            || !hasInlineContent(parent.node)
        ) {
            if (
                // It is the first child node of the parent
                !prevNode
                // It is not the first child node, and prevNode not a text node, and prevNode is safe to trim around
                || (
                    prevNode?.type === 'element' && prevNode.tag && !isInlineNode(prevNode))
            ) {
                text = text.replace(startsWithWhitespacePattern, NONE);
            } else {
                // previous node is a "no trim whitespaces arround element"
                if (
                // but previous node ends with a whitespace
                    prevNode?.type === 'element'
                ) {
                    if (
                        endsWithRenderedWhitespace(prevNode)
                        && (
                            !nextNode // either the current node is the last child of the parent
                            || (
                            // or the next node starts with a white space
                                nextNode?.type === 'element' && nextNode.children[0]?.type === 'text'
                                && !startsWithWhitespacePattern.test(nextNode.children[0].value)
                            )
                        )
                    ) {
                        text = text.replace(startsWithWhitespacePattern, NONE);
                    }
                }
            }
            if (
                !nextNode
                || nextNode?.type === 'element' && nextNode.tag && !isInlineNode(nextNode)
            ) {
                text = text.replace(endsWithWhitespacePattern, NONE);
            }
        } else {
            // now it is a textNode inside a "no trim whitespaces inside elements" node
            if (
                !prevNode // it the textnode is the first child of the node
                && startsWithWhitespacePattern.test(text[0]) // it starts with white space
                && parent?.prevNode?.type === 'text' // the prev of the node is a textNode as well
                && endsWithWhitespacePattern.test(parent.prevNode.value) // that prev is ends with a white
            ) {
                text = text.replace(startsWithWhitespacePattern, NONE);
            }
        }
    }

    return text;
}

/**
 * 'all' trims every text node, which is only lossless where the trimmed
 * whitespace isn't rendered. Between two pieces of inline content a whitespace
 * *is* rendered — it is what keeps the words apart — so exactly one space is
 * kept there, and nowhere else.
 */
function collapseAllWhitespaces(text: string, tree: ArrayLike<HtmlNode>, index: number, parent: ParentInfo | undefined) {
    if (!text) {
        return NONE;
    }

    text = text.replace(multipleWhitespacePattern, SINGLE_SPACE);

    const keepSpaceBefore = startsWithWhitespacePattern.test(text) && isRenderedSpaceBefore(tree, index, parent);
    const keepSpaceAfter = endsWithWhitespacePattern.test(text) && isRenderedSpaceAfter(tree, index, parent);

    const trimmedText = text.replace(edgeWhitespacePattern, NONE);
    if (!trimmedText) {
        // A whitespace-only node is the separator itself, so one space is enough
        return keepSpaceBefore && keepSpaceAfter ? SINGLE_SPACE : NONE;
    }

    return (keepSpaceBefore ? SINGLE_SPACE : NONE) + trimmedText + (keepSpaceAfter ? SINGLE_SPACE : NONE);
}

/**
 * Whether a whitespace right before `tree[index]` would be rendered as a space
 * separating it from what comes before, i.e. whether inline content ends there.
 *
 * Comments render nothing, so they are looked through. A preceding text node
 * that already ends with a whitespace brings its own separator, and once the
 * siblings run out the answer is the one the parent element inherited.
 */
function isRenderedSpaceBefore(tree: ArrayLike<HtmlNode>, index: number, parent: ParentInfo | undefined) {
    for (let i = index - 1; i >= 0; i--) {
        const sibling = tree[i];

        if (sibling.type === 'text') {
            if (sibling.value === NONE) continue;
            return !endsWithWhitespacePattern.test(sibling.value);
        }

        if (sibling.type === 'raw') return true;
        if (sibling.type !== 'element' || isNonRenderingNode(sibling)) continue;
        return isInlineNode(sibling) && !endsWithRenderedWhitespace(sibling);
    }

    return parent?.spaceBefore ?? false;
}

/**
 * Whether the last thing `node` renders is a whitespace, which then already
 * separates it from whatever follows: CSS collapses whitespace across an inline
 * boundary, so `<b>a </b><i> b</i>` renders like `<b>a </b><i>b</i>`.
 *
 * Only safe to ask about a node that has already been collapsed, which is why
 * `isRenderedSpaceAfter` has no mirror of this: the siblings after the current
 * index still carry their original whitespace. Elements whose content is not
 * collapsed at all (`<pre>`, `<textarea>`, an inline `white-space: pre`) answer
 * `false`, since a trailing space of theirs is their own text rather than a
 * separator.
 */
function endsWithRenderedWhitespace(node: HtmlElementNode): boolean {
    if (noWhitespaceCollapseElements.has(getTagName(node))) {
        return false;
    }

    if (hasWhitespacePreservingStyle(node)) {
        return false;
    }

    for (let i = node.children.length - 1; i >= 0; i--) {
        const child = node.children[i];

        if (child.type === 'text') {
            if (child.value === NONE) continue;
            return endsWithWhitespacePattern.test(child.value);
        }

        if (child.type === 'raw') return false;
        if (child.type !== 'element' || isNonRenderingNode(child)) continue;
        return endsWithRenderedWhitespace(child);
    }

    return false;
}

/**
 * The mirror image of `isRenderedSpaceBefore`. The nodes after `tree[index]`
 * haven't been collapsed yet: when the next one is a text node that starts with
 * a whitespace, it keeps that separator itself, so this one doesn't have to.
 */
function isRenderedSpaceAfter(tree: ArrayLike<HtmlNode>, index: number, parent: ParentInfo | undefined) {
    for (let i = index + 1; i < tree.length; i++) {
        const sibling = tree[i];

        if (sibling.type === 'text') {
            if (sibling.value === NONE) continue;
            return !startsWithWhitespacePattern.test(sibling.value);
        }

        if (sibling.type === 'raw') return true;
        if (sibling.type !== 'element' || isNonRenderingNode(sibling)) continue;
        return isInlineNode(sibling);
    }

    return parent?.spaceAfter ?? false;
}

function isNonRenderingNode(node: HtmlNode) {
    return nonRenderingElements.has(getTagName(node));
}

function getAdjacentNode(tree: ArrayLike<HtmlNode>, index: number, direction: -1 | 1) {
    for (let i = index + direction; i >= 0 && i < tree.length; i += direction) {
        const sibling = tree[i];
        // Unprocessed whitespace ahead is subject to the same block boundary.
        // Behind us it may already carry the separator we need to preserve.
        if (direction === 1 && sibling.type === 'text' && !sibling.value.replace(edgeWhitespacePattern, NONE)) continue;
        if (!isNonRenderingNode(sibling)) return sibling;
    }

    return undefined;
}

/*
 * A tagless node renders only its content, so treat it as
 * inline content — keeping a space that isn't needed is the harmless mistake.
 */
function isInlineNode(node: HtmlElementNode) {
    if (typeof node.tag !== 'string') return true;
    const tag = getTagName(node);
    return noTrimWhitespacesArroundElements.has(tag) || tag.includes('-');
}

function hasInlineContent(node: HtmlElementNode) {
    const tag = getTagName(node);
    return noTrimWhitespacesInsideElements.has(tag) || tag.includes('-');
}

/*
 * Returns true when the node carries an inline `style` attribute that preserves
 * whitespace (white-space: pre / pre-wrap / pre-line / break-spaces). Such nodes,
 * together with their whole subtree, are treated like <pre> and skipped, because
 * the recursion into `node.children` is what collapses descendant whitespace.
 */
function hasWhitespacePreservingStyle(node: HtmlElementNode) {
    const styleAttribute = Object.keys(node.attrs).find(name => name.toLowerCase() === 'style');
    const style = styleAttribute === undefined ? undefined : node.attrs[styleAttribute];
    return typeof style === 'string' && whitespacePreservingStylePattern.test(decodeHTMLAttribute(style));
}

function isTrimmableAroundNode(node: HtmlNode | undefined) {
    if (!node) return true;
    return isComment(node) || node.type === 'element' && !!node.tag && !isInlineNode(node);
}

export const collapseWhitespaceModule: HtmlnanoModule<CollapseType> = {
    onTree: collapseWhitespace
};
