import { createChildContext } from '../context.js';
import type { InternalModule, RunTree } from './index.js';
import { parser } from '../parser.js';
import { render } from '../render.js';
import { isDeclarativeShadowTemplate } from './helpers/isolatedScopes.js';
import { getTagName, isConditionalComment } from '../helpers.js';
import type { ProcessingContext, HtmlNode, HtmlTree } from '../types.js';

// Spec: https://docs.microsoft.com/en-us/previous-versions/windows/internet-explorer/ie-developer/compatibility/ms537512(v=vs.85)
const CONDITIONAL_COMMENT_OPEN_REGEXP = /^\[if\s+[^<>\s[\]][^<>[\]]*]>/;
const CONDITIONAL_COMMENT_START_REGEXP = /<!(?:--)?\[if\s/i;

// These elements contain literal text, not conditional comments. Noscript must
// also be safe with scripting enabled, when browsers treat it as raw text.
const textElements = new Set([
    'script', 'style', 'textarea', 'title', 'xmp', 'iframe',
    'noembed', 'noframes', 'noscript'
]);

async function minifyConditionalComments(tree: HtmlTree, context: ProcessingContext, runTree: RunTree): Promise<void> {
    let inPlaintext = false;

    async function visit(nodes: HtmlNode[], inShadowRoot = false): Promise<void> {
        // Neither forEach nor walk awaits async callbacks.
        for (let i = 0; i < nodes.length; i++) {
            // Plaintext consumes everything to EOF, even beyond its apparent
            // closing tag and ancestors in the parsed tree.
            if (inPlaintext) return;
            const node = nodes[i];

            if (node.type === 'comment') {
                if (isConditionalComment(node.value)) {
                    node.value = await minifyContentInsideConditionalComments(node.value, context, runTree, inShadowRoot);
                }
            } else if (node.type === 'element') {
                const tag = getTagName(node);
                if (tag === 'plaintext') {
                    inPlaintext = true;
                    return;
                }
                if (textElements.has(tag)) continue;
                if (node.children.length) {
                    await visit(node.children, inShadowRoot || isDeclarativeShadowTemplate(node));
                }
            }
        }
    }

    await visit(tree);
}

/** Minify content inside conditional comments */
export const minifyConditionalCommentsModule: InternalModule = (_settings, context, runTree) => ({
    run(tree) {
        return minifyConditionalComments(tree, context, runTree);
    }
});

function hasHtmlOpeningWithoutClosing(content: string) {
    return /<html\b/i.test(content) && !/<\/html>/i.test(content);
}

function hasUnclosedQuotedAttribute(content: string) {
    let isInsideTag = false;
    let quote: '"' | '\'' | null = null;

    for (let i = 0; i < content.length; i++) {
        const character = content[i];

        if (!isInsideTag) {
            if (character === '<' && /[A-Za-z!?/]/.test(content[i + 1] ?? '')) {
                isInsideTag = true;
            }
            continue;
        }

        if (quote) {
            if (character === quote) {
                quote = null;
            }
            continue;
        }

        if (character === '"' || character === '\'') {
            quote = character;
        } else if (character === '>') {
            isInsideTag = false;
        }
    }

    return quote !== null;
}

function shouldPreserveContent(content: string) {
    // The regular expressions deliberately handle only flat wrappers. Passing a
    // partial nested match back through htmlnano can move an inner closing marker.
    // Likewise, the parser may discard a tag whose quoted attribute never closes.
    return CONDITIONAL_COMMENT_START_REGEXP.test(content) || hasUnclosedQuotedAttribute(content);
}

async function minifyContentInsideConditionalComments(text: string, context: ProcessingContext, runTree: RunTree, inShadowRoot: boolean) {
    // Revealed conditions span separate nodes. Their children already run
    // through the normal pipeline, so only process complete hidden bodies.
    const open = CONDITIONAL_COMMENT_OPEN_REGEXP.exec(text)?.[0];
    const close = '<![endif]';
    if (!open || !text.endsWith(close)) return text;

    const content = text.slice(open.length, -close.length);
    if (shouldPreserveContent(content)) return text;

    const child = createChildContext(context, {
        minifyConditionalComments: false,
        ...(inShadowRoot && { removeUnusedCss: false })
    });
    const tree = await runTree(parser(content, child.parserOptions), child);
    let minified = render(tree, child.renderOptions);
    if (hasHtmlOpeningWithoutClosing(content) && /<\/html>/i.test(minified)) {
        minified = minified.replace(/<\/html>/i, '');
    }

    // Decoding references must not expose hidden content as active markup.
    return /--!?>/.test(minified) ? text : open + minified + close;
}
