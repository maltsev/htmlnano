import { parser } from './parser.js';
import { render } from './render.js';
import type { ElementMatcher, HtmlElement, HtmlInput, HtmlNode, HtmlTree, HtmlText, NodeMatcher, ProcessOptions, ValueMatcher } from './types.js';

function visit(nodes: HtmlNode[], callback: (node: HtmlNode) => HtmlNode): void {
    for (let i = 0; i < nodes.length; i++) {
        const node = callback(nodes[i]);
        nodes[i] = node;
        if (node.type === 'element' && node.content) visit(node.content, callback);
    }
}

function matchesNode(pattern: NodeMatcher, node: HtmlNode): boolean {
    if (typeof pattern === 'string' || pattern instanceof RegExp) {
        return node.type === 'text' && matches(pattern, node.value);
    }
    if (pattern.type && pattern.type !== 'element') {
        return node.type === pattern.type && matches(pattern, node);
    }
    if (node.type !== 'element') return false;
    const { content, ...element } = pattern;
    return matches(element, node) && (!content || !!node.content
        && content.every(part => node.content?.some(child => matchesNode(part, child))));
}

function matches(pattern: unknown, value: unknown): boolean {
    if (pattern instanceof RegExp) {
        if (typeof value !== 'string') return false;
        return pattern.global || pattern.sticky ? new RegExp(pattern).test(value) : pattern.test(value);
    }
    if (typeof pattern === 'boolean') return pattern === (value != null);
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
export function match(this: HtmlTree, pattern: string | RegExp | (string | RegExp)[], callback: (node: HtmlText) => HtmlNode): HtmlTree;
export function match<T extends ValueMatcher['type']>(this: HtmlTree, pattern: ValueMatcher & { type: T }, callback: (node: Extract<HtmlNode, { type: T }>) => HtmlNode): HtmlTree;
export function match(this: HtmlTree, pattern: NodeMatcher | NodeMatcher[], callback: (node: HtmlNode) => HtmlNode): HtmlTree;
export function match<T extends HtmlNode>(this: HtmlTree, pattern: NodeMatcher | NodeMatcher[], callback: (node: T) => HtmlNode): HtmlTree {
    const patterns = Array.isArray(pattern) ? pattern : [pattern];
    return this.walk(node => patterns.some(part => matchesNode(part, node)) ? callback(node as T) : node);
}

export function createTree(source: HtmlInput, options: ProcessOptions): HtmlTree {
    const settings = { ...options };
    const parse = settings.parser ?? parser;
    const nodes = typeof source === 'string' && !settings.skipParse
        ? parse(source, settings)
        : source;
    // Copy the root so processing a subtree never attaches methods to its parent's content.
    const tree: HtmlNode[] = typeof nodes === 'string' ? [{ type: 'text', value: nodes }] : [...nodes];
    return Object.assign(tree, { options: settings, parser: parse, render, messages: [], walk, match });
}
