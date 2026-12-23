import { parser } from './parser.js';
import { render } from './render.js';
import type { HtmlInput, HtmlNode, HtmlTree, ProcessOptions } from './types.js';

function visit(nodes: HtmlNode[], callback: (node: HtmlNode) => HtmlNode): void {
    for (let i = 0; i < nodes.length; i++) {
        const node = callback(nodes[i]);
        nodes[i] = node;
        if (node.type === 'element' && node.content) visit(node.content, callback);
    }
}

function walk(this: HtmlTree, callback: (node: HtmlNode) => HtmlNode): HtmlTree {
    visit(this, callback);
    return this;
}

export function createTree(source: HtmlInput, options: ProcessOptions): HtmlTree {
    const settings = { ...options };
    // Copy caller-owned arrays so tree methods never leak onto a parent node's content.
    const nodes = typeof source === 'string' ? parser(source, settings) : [...source];
    return Object.assign(nodes, { options: settings, render, messages: [], walk });
}
