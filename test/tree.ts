import { createContext } from '../src/context.ts';
import { walkElements } from '../src/tree.ts';
import { expect } from 'expect';
import * as htmlnano from '../dist/index.mjs';

describe('htmlnano tree', () => {
    it('visits replacement children with their new parent and supports in-place edits', () => {
        const nodes = htmlnano.parse('<p>old</p>tail');
        const seen: string[] = [];
        htmlnano.walk(nodes, (node, parent) => {
            seen.push([parent?.tag ?? 'root', node.type].join('/'));
            if (node.type === 'element') return htmlnano.parse('<b>new</b>')[0];
            node.value = node.value.toUpperCase();
            return;
        });
        expect(seen).toEqual(['root/element', 'b/text', 'root/text']);
        expect(htmlnano.render(nodes)).toBe('<b>NEW</b>TAIL');
    });

    it('removes adjacent elements and skips only the requested subtree', () => {
        const nodes = htmlnano.parse('<div><i></i><i></i><template><i></i></template>text<b></b></div>');
        const seen: string[] = [];
        htmlnano.walkElements(nodes, (node, parent) => {
            seen.push([parent?.tag ?? 'root', node.tag].join('/'));
            if (node.tag === 'i') return null;
            if (node.tag === 'template') return 'skip';
            node.attrs.hidden = true;
            return;
        });
        expect(seen).toEqual(['root/div', 'div/i', 'div/i', 'div/template', 'div/b']);
        expect(htmlnano.render(nodes)).toBe('<div hidden><template><i></i></template>text<b hidden></b></div>');
    });

    it('stops inside an unwrapped list without losing edits or unvisited siblings', () => {
        const nodes = htmlnano.parse('<i></i><div><span><i></i><b>x</b>y</span>z</div>tail');
        const seen: string[] = [];
        htmlnano.walk(nodes, (node, parent) => {
            if (node.type !== 'element') throw new Error('walk continued past stop');
            seen.push([parent?.tag ?? 'root', node.tag].join('/'));
            if (node.tag === 'i') return null;
            if (node.tag === 'span') return node.children;
            if (node.tag === 'b') return 'stop';
            return;
        });
        expect(seen).toEqual(['root/i', 'root/div', 'div/span', 'div/i', 'div/b']);
        expect(htmlnano.render(nodes)).toBe('<div><b>x</b>yz</div>tail');
    });

    it('removes merged nodes while keeping whitespace and the following barrier', async () => {
        const scripts = '<script>a()</script> <script>b()</script><script>c()</script>';
        const styles = '<style>a{}</style><style>b{}</style><style>c{}</style>';
        const tree = htmlnano.parse(scripts + styles + scripts);
        await htmlnano.minifyTree(tree, {
            preset: {},
            mergeScripts: true, mergeStyles: true
        });
        const html = htmlnano.render(tree);
        const merged = ' <script>a()\n;\nb()\n;\nc()</script>';
        expect(html).toBe(merged + '<style>a{} b{} c{}</style>' + merged);
        expect(tree.map(node => node.type === 'element' ? node.tag : node.value))
            .toEqual([' ', 'script', 'style', ' ', 'script']);
    });

    it('walks replacements in document order and visits text nodes', () => {
        const tree = htmlnano.parse('<p>old</p>tail');
        const seen: string[] = [];
        htmlnano.walk(tree, (node) => {
            if (node.type !== 'element') {
                seen.push(node.value);
                return { ...node, value: node.value.toUpperCase() };
            }
            seen.push(node.tag);
            return { type: 'element', tag: 'b', attrs: {}, children: [{ type: 'text', value: 'new' }] };
        });
        expect(seen).toEqual(['p', 'new', 'tail']);
        expect(htmlnano.render(tree)).toBe('<b>NEW</b>TAIL');
    });

    it('visits unwrapped children and skips deleted subtrees', () => {
        const tree = htmlnano.parse('<div><span>a<b>drop</b>c</span>d</div>');
        const seen: string[] = [];
        htmlnano.walk(tree, (node) => {
            if (node.type === 'text') seen.push(node.value);
            if (node.type === 'element' && node.tag === 'span') return node.children;
            if (node.type === 'element' && node.tag === 'b') return null;
            return node;
        });
        expect(seen).toEqual(['a', 'c', 'd']);
        expect(htmlnano.render(tree)).toBe('<div>acd</div>');
    });

    it('processes parsed nodes without reparsing or attaching methods to the input array', async () => {
        const nodes = htmlnano.parse('<div><!-- drop -->text</div>');
        const result = await htmlnano.minifyTree(nodes, { preset: {}, removeComments: true });
        expect(htmlnano.render(result)).toBe('<div>text</div>');
        expect(result).toBe(nodes);
        expect(Object.getOwnPropertyNames(nodes)).toEqual(['0', 'length']);
    });

    it('walks text separately from comments and doctypes with similar markup', () => {
        const tree = htmlnano.parse('<!DOCTYPE html><!--x-->');
        tree.push({ type: 'text', value: '<!--x-->' }, { type: 'text', value: '<!DOCTYPE html>' });
        htmlnano.walk(tree, (node) => {
            if (node.type === 'text') return { ...node, value: 'text' };
            if (node.type === 'comment') return { ...node, value: 'y' };
            return node;
        });
        expect(htmlnano.render(tree)).toBe('<!DOCTYPE html><!--y-->texttext');
    });

    it('leaves markup in explicit text nodes alone during comment and doctype passes', async () => {
        const comment = '<!--[if IE]><p>one   two</p><![endif]-->';
        const result = await htmlnano.minifyTree([
            { type: 'text', value: '<!DOCTYPE html>' },
            { type: 'text', value: '<!--keep-->' },
            { type: 'text', value: comment },
            { type: 'comment', value: 'drop' }
        ], { preset: {}, normalizeDoctype: true, removeComments: 'all', minifyConditionalComments: true });
        expect(htmlnano.render(result)).toBe('<!DOCTYPE html><!--keep-->' + comment);
    });

    it('keeps custom raw markup opaque while transforming adjacent text', async () => {
        const value = '<svg><text>  &copy;  </text></svg>';
        const result = await htmlnano.minify('<p>&copy;   <span></span>   end</p>', {
            preset: {},
            custom(tree) {
                htmlnano.walk(tree, node => node.type === 'element' && node.tag === 'span'
                    ? { type: 'raw', value }
                    : node);
                return tree;
            },
            collapseWhitespace: 'all',
            minifyCharacterReferences: true
        });
        expect(result).toBe(`<p>© ${value} end</p>`);
    });

    it('keeps styles in source order across opaque markup', async () => {
        const result = await htmlnano.minifyTree([
            ...htmlnano.parse('<style>a{color:red}</style>'),
            { type: 'raw', value: '<style>a{color:blue}</style>' },
            ...htmlnano.parse('<style>a{color:green}</style>')
        ], { preset: {}, mergeStyles: true });
        expect(htmlnano.render(result)).toBe('<style>a{color:red}</style><style>a{color:blue}</style><style>a{color:green}</style>');
    });

    it('walks an existing child array in place and preserves the tail on stop', () => {
        const [parent] = htmlnano.parse('<div><span>one<i></i></span><b></b><i></i></div>');
        if (parent.type !== 'element') throw new Error('Expected div');
        walkElements(parent.children, (node) => {
            if (node.tag === 'span') return node.children;
            if (node.tag === 'i') return null;
            return 'stop';
        });
        expect(htmlnano.render(parent)).toBe('<div>one<b></b><i></i></div>');
    });

    it('isolates nested settings while preserving callbacks and shared references within a run', () => {
        const pattern = /^icon/g;
        const base = new URL('https://example.com');
        const custom: htmlnano.CustomModule = tree => tree;
        const settings = { singleTags: [pattern, pattern] };
        const options = { minifyUrls: base, custom: [custom] };
        const first = createContext(options, settings);
        const second = createContext(options, settings);
        expect(first.options.custom).toEqual([custom]);
        expect(first.options.custom).not.toBe(options.custom);
        expect(first.options.minifyUrls).not.toBe(base);
        const [one, two] = first.renderOptions.singleTags ?? [];
        expect(one).toBe(two);
        expect(one).not.toBe(pattern);
        expect(one).not.toBe(second.renderOptions.singleTags?.[0]);
        expect(first.state).not.toBe(second.state);
    });

    it('processes a template child array in place without attaching run state', async () => {
        const nodes = htmlnano.parse('<template><!--drop--><template><p>x</p></template></template>');
        const outer = nodes[0];
        if (outer.type !== 'element') throw new Error('Expected template');
        const content = outer.children;
        const result = await htmlnano.minifyTree(nodes, { preset: {}, minifyHtmlTemplate: htmlnano.defaultTemplateRules, removeComments: true });
        expect(htmlnano.render(result)).toBe('<template><template><p>x</p></template></template>');
        expect(outer.children).toBe(content);
        htmlnano.walkElements(nodes, (node) => {
            expect(Reflect.ownKeys(node.children)).toEqual(Reflect.ownKeys([...node.children]));
        });
    });

    it('resolves plugin quote preferences against the current force setting', () => {
        const context = createContext({ removeAttributeQuotes: true });
        expect(context.renderOptions.quoteAllAttributes).toBe(false);
        context.renderOptions.quoteAllAttributes = true;
        expect(context.renderOptions.quoteAllAttributes).toBe(true);
        context.options.removeAttributeQuotes = { force: true };
        expect(context.renderOptions.quoteAllAttributes).toBe(false);
        context.options.removeAttributeQuotes = false;
        expect(context.renderOptions.quoteAllAttributes).toBe(true);
        expect(createContext().renderOptions.quoteAllAttributes).toBeUndefined();
    });

    it('isolates concurrent runs with frozen configuration and replacement trees', async () => {
        const settings = Object.freeze({ quoteAllAttributes: true, lowerCaseTags: true });
        const moduleOptions = Object.freeze({ force: false });
        const options = Object.freeze({
            removeAttributeQuotes: moduleOptions,
            async custom(tree, resolved, context) {
                expect(context.options).toBe(resolved);
                expect(context.parserOptions.lowerCaseTags).toBe(true);
                if (tree[0].type === 'element' && tree[0].tag === 'p' && typeof resolved.removeAttributeQuotes === 'object') {
                    resolved.removeAttributeQuotes.force = true;
                    context.renderOptions.quoteStyle = 1;
                }
                await Promise.resolve();
                return [...tree];
            }
        } satisfies htmlnano.HtmlnanoOptions);
        const [first, second] = await Promise.all(['P', 'B'].map(tag =>
            htmlnano.minify(`<${tag} id="a" title="a b"></${tag}>`, { ...options, preset: {}, processOptions: settings })));
        expect(first).not.toHaveProperty('messages');
        expect(first).toBe('<p id=a title=\'a b\'></p>');
        expect(second).toBe('<b id="a" title="a b"></b>');
        expect(moduleOptions.force).toBe(false);
    });
});
