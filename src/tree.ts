import { parser } from './parser.js';
import { render } from './render.js';
import type { HtmlElementNode, HtmlInput, HtmlNode, HtmlTree, ProcessOptions, WalkCallback } from './types.js';

// Propagate a stop through all active sibling lists, keeping their unvisited tails.
function visit(nodes: HtmlNode[], callback: WalkCallback, parent: HtmlElementNode | null): boolean {
    let replacements: HtmlNode[] | undefined;
    let stopped = false;
    for (let i = 0; i < nodes.length; i++) {
        const original = nodes[i];
        const result = callback(original, parent);
        if (result === null || Array.isArray(result)) {
            replacements ??= nodes.slice(0, i);
            if (result) {
                stopped = visit(result, callback, parent);
                for (const child of result) replacements.push(child);
            }
        } else {
            const node = typeof result === 'object' ? result : original;
            if (replacements) replacements.push(node);
            else nodes[i] = node;
            stopped = result === 'stop';
            if (!stopped && result !== 'skip' && node.type === 'element') {
                stopped = visit(node.children, callback, node);
            }
        }
        if (stopped) {
            if (replacements) {
                for (let j = i + 1; j < nodes.length; j++) replacements.push(nodes[j]);
            }
            break;
        }
    }
    if (replacements) {
        nodes.length = 0;
        for (const node of replacements) nodes.push(node);
    }
    return stopped;
}

/**
 * Visit nodes in pre-order with their parent (null at the root). Return nothing
 * to keep a node, null to remove it, 'skip' to skip children or 'stop' to finish.
 * A replacement node contributes only its children to the remaining walk.
 * For an array replacement, visit each inserted node, including its children.
 */
export function walk(nodes: HtmlNode[], callback: WalkCallback): void {
    visit(nodes, callback, null);
}

/** Like walk, but invoke the callback only for elements. */
export function walkElements(nodes: HtmlNode[], callback: WalkCallback<HtmlElementNode>): void {
    walk(nodes, (node, parent) => node.type === 'element' ? callback(node, parent) : undefined);
}

function walkTree(this: HtmlTree, callback: WalkCallback): HtmlTree {
    walk(this, callback);
    return this;
}

export function createTree(source: HtmlInput, options: ProcessOptions): HtmlTree {
    const settings = { ...options };
    // Copy caller-owned arrays so tree methods never leak onto a parent node's content.
    const nodes = typeof source === 'string' ? parser(source, settings) : [...source];
    return Object.assign(nodes, { options: settings, render, messages: [], walk: walkTree });
}
