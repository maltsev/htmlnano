import { expect } from 'expect';
import htmlnano from '../dist/index.mjs';

describe('htmlnano tree', () => {
    it('walks replacements in document order and visits text nodes', async () => {
        const { tree } = await htmlnano.process('<p>old</p>tail', {}, {});
        const seen: string[] = [];
        expect(tree.walk((node) => {
            if (node.type !== 'element') {
                seen.push(node.value);
                return { ...node, value: node.value.toUpperCase() };
            }
            seen.push(node.tag || '');
            return { type: 'element', tag: 'b', content: [{ type: 'text', value: 'new' }] };
        })).toBe(tree);
        expect(seen).toEqual(['p', 'new', 'tail']);
        expect(tree.render(tree)).toBe('<b>NEW</b>TAIL');
    });

    it('matches nested patterns, attribute presence and alternatives once per node', async () => {
        const result = await htmlnano.process('<p id="a">one</p><p id="b">two</p><p>three</p>', {}, {});
        const ids: string[] = [];
        result.tree.match([
            { tag: /^p$/, attrs: { id: /^a/, hidden: false }, content: ['one'] },
            { attrs: { id: true }, content: [/^o/] }
        ], (node) => {
            ids.push(String(node.attrs?.id));
            node.tag = 'b';
            return node;
        });
        expect(ids).toEqual(['a']);
        result.tree.match(/^[a-z]+$/g, text => ({ ...text, value: text.value.toUpperCase() }));
        expect(result.html).toBe('<b id="a">ONE</b><p id="b">TWO</p><p>THREE</p>');
    });

    it('processes parsed nodes without reparsing or attaching methods to the input array', async () => {
        const nodes = htmlnano.parser('<div><!-- drop -->text</div>');
        const result = await htmlnano.process(nodes, { removeComments: true }, {}, {
            parser() { throw new Error('unexpected parse'); }
        });
        expect(result.html).toBe('<div>text</div>');
        expect(nodes).not.toHaveProperty('walk');
    });

    it('matches text separately from comments and doctypes with identical values', async () => {
        const { tree } = await htmlnano.process('<!DOCTYPE html><!--x-->', {}, {});
        tree.push({ type: 'text', value: '<!--x-->' }, { type: 'text', value: '<!DOCTYPE html>' });
        tree.match(/^</, node => ({ ...node, value: 'text' }));
        tree.match({ type: 'comment', value: /x/ }, node => ({ ...node, value: '<!--y-->' }));
        expect(tree.render(tree)).toBe('<!DOCTYPE html><!--y-->texttext');
    });

    it('leaves markup in explicit text nodes alone during comment and doctype passes', async () => {
        const comment = '<!--[if IE]><p>one   two</p><![endif]-->';
        const result = await htmlnano.process([
            { type: 'text', value: '<!DOCTYPE html>' },
            { type: 'text', value: '<!--keep-->' },
            { type: 'text', value: comment },
            { type: 'comment', value: '<!--drop-->' }
        ], { normalizeDoctype: true, removeComments: 'all', minifyConditionalComments: true }, {});
        expect(result.html).toBe('<!DOCTYPE html><!--keep-->' + comment);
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
