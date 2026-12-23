import { parser } from 'posthtml-parser';
import { render } from './render.js';
import type { ElementMatcher, HtmlElement, HtmlInput, HtmlNode, HtmlTree, NodeMatcher, ProcessOptions } from './types.js';

function visit(nodes: HtmlNode[], callback: (node: HtmlNode) => HtmlNode): void {
    for (let i = 0; i < nodes.length; i++) {
        const node = callback(nodes[i]);
        nodes[i] = node;
        // Walk the replacement's children, including fragments returned by custom modules.
        const children = Array.isArray(node) ? node : typeof node === 'object' && node?.content;
        if (Array.isArray(children)) visit(children, callback);
    }
}

function matches(pattern: unknown, value: unknown): boolean {
    if (pattern instanceof RegExp) {
        if (typeof value !== 'string') return false;
        return pattern.global || pattern.sticky ? new RegExp(pattern).test(value) : pattern.test(value);
    }
    if (typeof pattern === 'boolean') return pattern === (value != null);
    if (Array.isArray(pattern)) {
        return Array.isArray(value) && pattern.every(part => value.some(child => matches(part, child)));
    }
    if (pattern && typeof pattern === 'object') {
        return !!value && typeof value === 'object'
            && Object.entries(pattern).every(([key, part]) => matches(part, Reflect.get(value, key)));
    }
    return pattern === value;
}

function walk(this: HtmlTree, callback: (node: HtmlNode) => HtmlNode): HtmlTree {
    visit(this, callback);
    return this;
}

export function match(this: HtmlTree, pattern: ElementMatcher | ElementMatcher[], callback: (node: HtmlElement) => HtmlNode): HtmlTree;
export function match(this: HtmlTree, pattern: string | RegExp | (string | RegExp)[], callback: (node: string) => HtmlNode): HtmlTree;
export function match(this: HtmlTree, pattern: NodeMatcher | NodeMatcher[], callback: (node: HtmlNode) => HtmlNode): HtmlTree;
export function match<T extends HtmlNode>(this: HtmlTree, pattern: NodeMatcher | NodeMatcher[], callback: (node: T) => HtmlNode): HtmlTree {
    const patterns = Array.isArray(pattern) ? pattern : [pattern];
    return this.walk(node => patterns.some(part => matches(part, node)) ? callback(node as T) : node);
}

export function createTree(source: HtmlInput, options: ProcessOptions): HtmlTree {
    const settings = { ...options };
    const parse = settings.parser ?? parser;
    const nodes = typeof source === 'string' && !settings.skipParse
        ? parse(source, settings)
        : source;
    // Copy the root so processing a subtree never attaches methods to its parent's content.
    const tree = typeof nodes === 'string' ? [nodes] : [...nodes] as HtmlNode[];
    return Object.assign(tree, { options: settings, parser: parse, render, messages: [], walk, match });
}
