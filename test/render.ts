import { expect } from 'expect';
import { render } from '../dist/index.mjs';
import * as htmlnano from '../dist/index.mjs';

describe('render', () => {
    it('preserves raw text, nested fragments and scalar content without mutating nodes', () => {
        const node = Object.freeze({ tag: 'script', content: 'a < b && c' });
        const tree = ['<!--x-->', [node, { tag: false, content: [0, false as const, NaN, null, undefined, '&amp;'] }], {}];
        expect(render(tree)).toBe('<!--x--><script>a < b && c</script>0&amp;<div></div>');
        expect(node.content).toBe('a < b && c');
    });

    it('quotes attributes by default and omits only safe quotes when requested', () => {
        const node = { tag: 'INPUT', attrs: { disabled: true, hidden: false, id: 'a', value: '', title: 'x y', size: 2 } };
        expect(render(node)).toBe('<INPUT disabled id="a" value="" title="x y" size="2">');
        expect(render(node, { quoteAllAttributes: false })).toBe('<INPUT disabled id=a value title="x y" size="2">');
    });

    it('chooses attribute delimiters after double-quote replacement', () => {
        const node = { tag: 'img', attrs: { alt: 'say "hi"' } };
        expect(render(node, { quoteStyle: 0 })).toBe('<img alt="say &quot;hi&quot;">');
        expect(render(node, { quoteStyle: 0, replaceQuote: false })).toBe(`<img alt='say "hi"'>`);
        expect(render(node, { quoteStyle: 1 })).toBe(`<img alt='say &quot;hi&quot;'>`);
    });

    it('protects apostrophes inside single-quoted JSON and keeps plain arrays double-quoted', () => {
        const attrs = { data: `[{"name":"O'Brien"}]`, list: '[1,2]' };
        expect(render({ tag: 'br', attrs })).toBe(`<br data='[{"name":"O&#39;Brien"}]' list="[1,2]">`);
    });

    it('combines custom names and patterns with built-in void tags', () => {
        const pattern = /^x-/g;
        const nodes = [{ tag: 'br' }, { tag: 'Icon' }, { tag: 'x-a' }, { tag: 'x-b' }];
        expect(render(nodes, { singleTags: ['icon', pattern], closingSingleTag: 'slash' }))
            .toBe('<br /><Icon /><x-a /><x-b />');
        expect(pattern.lastIndex).toBe(0);
        expect(render({ tag: 'br', content: 'tail' }, { closingSingleTag: 'tag' })).toBe('<br></br>tail');
    });

    it('uses node-specific closing styles only in closeAs mode', () => {
        const nodes = [{ tag: 'li', closeAs: 'default' as const, content: 'item' }, { tag: 'path', closeAs: 'slash' as const }];
        expect(render(nodes)).toBe('<li>item</li><path></path>');
        expect(render(nodes, { closingSingleTag: 'closeAs' })).toBe('<li>item<path />');
    });

    it('uses the same renderer for modules and lazy output with per-call options', async () => {
        const source = '<p id="a">text</p>';
        const [quoted, bare] = await Promise.all([
            htmlnano.process(source, {}, {}),
            htmlnano.process(source, { removeAttributeQuotes: true }, {})
        ]);
        expect(quoted.tree).toHaveProperty('render', render);
        expect(quoted.html).toBe(source);
        expect(bare.html).toBe('<p id=a>text</p>');
        quoted.tree[0] = { type: 'element', tag: 'p', content: [{ type: 'text', value: 'changed' }] };
        expect(quoted.html).toBe('<p>changed</p>');
    });
});
