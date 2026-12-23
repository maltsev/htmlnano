import { parser } from './parser.js';
import { render } from './render.js';
import type { HtmlInput, HtmlNode, HtmlTree, ProcessOptions, WalkCallback } from './types.js';

function visit(nodes: HtmlNode[], callback: WalkCallback): void {
    let replacements: HtmlNode[] | undefined;
    for (let i = 0; i < nodes.length; i++) {
        const node = callback(nodes[i]);
        if (node === null || Array.isArray(node)) {
            replacements ??= nodes.slice(0, i);
            if (node) {
                visit(node, callback);
                for (const child of node) replacements.push(child);
            }
            continue;
        }
        if (replacements) replacements.push(node);
        else nodes[i] = node;
        if (node.type === 'element') visit(node.children, callback);
    }
    if (replacements) {
        nodes.length = 0;
        for (const node of replacements) nodes.push(node);
    }
}

function walk(this: HtmlTree, callback: WalkCallback): HtmlTree {
    visit(this, callback);
    return this;
}

export function createTree(source: HtmlInput, options: ProcessOptions): HtmlTree {
    const settings = { ...options };
    // Copy caller-owned arrays so tree methods never leak onto a parent node's content.
    const nodes = typeof source === 'string' ? parser(source, settings) : [...source];
    return Object.assign(nodes, { options: settings, render, messages: [], walk });
}
