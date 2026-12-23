import { expect } from 'expect';
import * as htmlnano from '../dist/index.mjs';

describe('htmlnano tree', () => {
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
