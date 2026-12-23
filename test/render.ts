import { expect } from 'expect';
import { render } from '../dist/index.mjs';
import * as htmlnano from '../dist/index.mjs';

import type { HtmlElement, HtmlAttributes, HtmlNode } from '../dist/index.mjs';

function element(tag: string, attrs: HtmlAttributes = {}, children: HtmlNode[] = []): HtmlElement {
    return { type: 'element', tag, attrs, children };
}

describe('render', () => {
    it('renders a flat list of native nodes without mutating them', () => {
        const node = Object.freeze(element('script', {}, [{ type: 'text', value: 'a < b && c' }]));
        expect(render([{ type: 'comment', value: 'x' }, node, { type: 'raw', value: '<svg/>' }]))
            .toBe('<!--x--><script>a < b && c</script><svg/>');
        expect(node.children).toEqual([{ type: 'text', value: 'a < b && c' }]);
    });

    it('rejects scalars, untyped objects and nested fragments', () => {
        for (const invalid of [false, 0, 'markup', {}, { tag: 'p' }, [element('br')]]) {
            expect(() => render([invalid as HtmlNode])).toThrow(TypeError);
        }
    });

    it('quotes attributes by default and omits only safe quotes when requested', () => {
        const node = element('INPUT', { disabled: true, id: 'a', value: '', title: 'x y', size: '2' });
        expect(render(node)).toBe('<INPUT disabled id="a" value="" title="x y" size="2">');
        expect(render(node, { quoteAllAttributes: false })).toBe('<INPUT disabled id=a value title="x y" size=2>');
    });

    it('chooses attribute delimiters after double-quote replacement', () => {
        const node = element('img', { alt: 'say "hi"' });
        expect(render(node, { quoteStyle: 0 })).toBe('<img alt="say &quot;hi&quot;">');
        expect(render(node, { quoteStyle: 0, replaceQuote: false })).toBe(`<img alt='say "hi"'>`);
        expect(render(node, { quoteStyle: 1 })).toBe(`<img alt='say &quot;hi&quot;'>`);
    });

    it('protects apostrophes inside single-quoted JSON and keeps plain arrays double-quoted', () => {
        const attrs = { data: `[{"name":"O'Brien"}]`, list: '[1,2]' };
        expect(render(element('br', attrs))).toBe(`<br data='[{"name":"O&#39;Brien"}]' list="[1,2]">`);
    });

    it('combines custom names and patterns with built-in void tags', () => {
        const pattern = /^x-/g;
        const nodes = ['br', 'Icon', 'x-a', 'x-b'].map(tag => element(tag));
        expect(render(nodes, { singleTags: ['icon', pattern], closingSingleTag: 'slash' }))
            .toBe('<br /><Icon /><x-a /><x-b />');
        expect(pattern.lastIndex).toBe(0);
        expect(render(element('br', {}, [{ type: 'text', value: 'tail' }]), { closingSingleTag: 'tag' })).toBe('<br></br>tail');
    });

    it('renders each serialization flag independently from void element options', () => {
        const nodes: HtmlElement[] = [
            { ...element('head'), serialization: { omitStartTag: true } },
            { ...element('li', {}, [{ type: 'text', value: 'item' }]), serialization: { omitEndTag: true } },
            { ...element('path'), serialization: { selfClosing: true } },
            element('br')
        ];
        expect(render(nodes)).toBe('</head><li>item<path /><br>');
        expect(render(nodes, { closingSingleTag: 'tag' })).toBe('</head><li>item<path /><br></br>');
    });

    it('renders plain trees lazily with per-call options', async () => {
        const source = '<p id="a">text</p>';
        const [quoted, bare] = await Promise.all([
            htmlnano.process(source, {}, {}),
            htmlnano.process(source, { removeAttributeQuotes: true }, {})
        ]);
        expect(quoted.tree).not.toHaveProperty('render');
        expect(render(bare.tree, { quoteAllAttributes: false })).toBe(bare.html);
        expect(quoted.html).toBe(source);
        expect(bare.html).toBe('<p id=a>text</p>');
        quoted.tree[0] = element('p', {}, [{ type: 'text', value: 'changed' }]);
        expect(quoted.html).toBe('<p>changed</p>');
    });
});
