import { expect } from 'expect';
import * as htmlnano from '../dist/index.mjs';

describe('htmlnano tree', () => {
    it('visits replacement children with their new parent and supports in-place edits', () => {
        const nodes = htmlnano.parser('<p>old</p>tail');
        const seen: string[] = [];
        htmlnano.walk(nodes, (node, parent) => {
            seen.push([parent?.tag ?? 'root', node.type].join('/'));
            if (node.type === 'element') return htmlnano.parser('<b>new</b>')[0];
            node.value = node.value.toUpperCase();
            return;
        });
        expect(seen).toEqual(['root/element', 'b/text', 'root/text']);
        expect(htmlnano.render(nodes)).toBe('<b>NEW</b>TAIL');
    });

    it('removes adjacent elements and skips only the requested subtree', () => {
        const nodes = htmlnano.parser('<div><i></i><i></i><template><i></i></template>text<b></b></div>');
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
        const nodes = htmlnano.parser('<i></i><div><span><i></i><b>x</b>y</span>z</div>tail');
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
        const { tree, html } = await htmlnano.process(scripts + styles + scripts, {
            mergeScripts: true, mergeStyles: true
        }, {});
        const merged = ' <script>a()\n;\nb()\n;\nc()</script>';
        expect(html).toBe(merged + '<style>a{} b{} c{}</style>' + merged);
        expect(tree.map(node => node.type === 'element' ? node.tag : node.value))
            .toEqual([' ', 'script', 'style', ' ', 'script']);
    });

    it('walks replacements in document order and visits text nodes', async () => {
        const { tree } = await htmlnano.process('<p>old</p>tail', {}, {});
        const seen: string[] = [];
        expect(tree.walk((node) => {
            if (node.type !== 'element') {
                seen.push(node.value);
                return { ...node, value: node.value.toUpperCase() };
            }
            seen.push(node.tag);
            return { type: 'element', tag: 'b', attrs: {}, children: [{ type: 'text', value: 'new' }] };
        })).toBe(tree);
        expect(seen).toEqual(['p', 'new', 'tail']);
        expect(tree.render(tree)).toBe('<b>NEW</b>TAIL');
    });

    it('visits unwrapped children and skips deleted subtrees', async () => {
        const { tree } = await htmlnano.process('<div><span>a<b>drop</b>c</span>d</div>', {}, {});
        const seen: string[] = [];
        tree.walk((node) => {
            if (node.type === 'text') seen.push(node.value);
            if (node.type === 'element' && node.tag === 'span') return node.children;
            if (node.type === 'element' && node.tag === 'b') return null;
            return node;
        });
        expect(seen).toEqual(['a', 'c', 'd']);
        expect(tree.render(tree)).toBe('<div>acd</div>');
    });

    it('processes parsed nodes without reparsing or attaching methods to the input array', async () => {
        const nodes = htmlnano.parser('<div><!-- drop -->text</div>');
        const result = await htmlnano.process(nodes, { removeComments: true }, {}, {
            parser() { throw new Error('unexpected parse'); }
        });
        expect(result.html).toBe('<div>text</div>');
        expect(nodes).not.toHaveProperty('walk');
    });

    it('walks text separately from comments and doctypes with similar markup', async () => {
        const { tree } = await htmlnano.process('<!DOCTYPE html><!--x-->', {}, {});
        tree.push({ type: 'text', value: '<!--x-->' }, { type: 'text', value: '<!DOCTYPE html>' });
        tree.walk((node) => {
            if (node.type === 'text') return { ...node, value: 'text' };
            if (node.type === 'comment') return { ...node, value: 'y' };
            return node;
        });
        expect(tree.render(tree)).toBe('<!DOCTYPE html><!--y-->texttext');
    });

    it('leaves markup in explicit text nodes alone during comment and doctype passes', async () => {
        const comment = '<!--[if IE]><p>one   two</p><![endif]-->';
        const result = await htmlnano.process([
            { type: 'text', value: '<!DOCTYPE html>' },
            { type: 'text', value: '<!--keep-->' },
            { type: 'text', value: comment },
            { type: 'comment', value: 'drop' }
        ], { normalizeDoctype: true, removeComments: 'all', minifyConditionalComments: true }, {});
        expect(result.html).toBe('<!DOCTYPE html><!--keep-->' + comment);
    });

    it('keeps custom raw markup opaque while transforming adjacent text', async () => {
        const value = '<svg><text>  &copy;  </text></svg>';
        const result = await htmlnano.process('<p>&copy;   <icon></icon>   end</p>', {
            custom(tree) {
                return tree.walk(node => node.type === 'element' && node.tag === 'icon'
                    ? { type: 'raw', value }
                    : node);
            },
            collapseWhitespace: 'all',
            minifyCharacterReferences: true
        }, {});
        expect(result.html).toBe(`<p>© ${value} end</p>`);
    });

    it('keeps styles in source order across opaque markup', async () => {
        const result = await htmlnano.process([
            ...htmlnano.parser('<style>a{color:red}</style>'),
            { type: 'raw', value: '<style>a{color:blue}</style>' },
            ...htmlnano.parser('<style>a{color:green}</style>')
        ], { mergeStyles: true }, {});
        expect(result.html).toBe('<style>a{color:red}</style><style>a{color:blue}</style><style>a{color:green}</style>');
    });

    it('keeps messages and mutable settings local to each call', async () => {
        const settings = Object.freeze({ quoteAllAttributes: true });
        const first = await htmlnano.process('<p id="a"></p>', {
            custom(tree) {
                tree.messages.push('changed');
                tree.options.quoteAllAttributes = false;
                return tree;
            }
        }, {}, settings);
        const second = await htmlnano.process(first.html, {}, {}, settings);
        expect(first.messages).toEqual(['changed']);
        expect(second.messages).toEqual([]);
        expect(first.html).toBe('<p id=a></p>');
        expect(second.html).toBe('<p id="a"></p>');
    });
});
