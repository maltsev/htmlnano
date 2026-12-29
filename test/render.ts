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

    it('selects the cheaper escaped delimiter independently for each attribute', () => {
        const node = element('img', { alt: 'say "hi"', title: `a'b'c"d`, data: `a'b"c` });
        const expected = `<img alt='say "hi"' title="a'b'c&quot;d" data='a&#39;b"c'>`;
        expect(render(node)).toBe(expected);
        expect(render(node, { quoteStyle: 0 })).toBe(expected);
        expect(render(node, { quoteStyle: 0, replaceQuote: false })).toBe(expected);
    });

    it('applies explicit preferences to JSON and ordinary strings alike', () => {
        const node = element('img', { alt: '{"a":1}' });
        expect(render(node, { quoteStyle: 1 })).toBe(`<img alt='{"a":1}'>`);
        expect(render(node, { quoteStyle: 1, replaceQuote: true })).toBe(`<img alt='{&quot;a&quot;:1}'>`);
        expect(render(node, { quoteStyle: 2, replaceQuote: false })).toBe('<img alt="{&quot;a&quot;:1}">');
        expect(render(node, { replaceQuote: true })).toBe('<img alt="{&quot;a&quot;:1}">');
    });

    it('retains namespaces across cloning and respects XML mode for hand-built nodes', () => {
        const xml = htmlnano.parse('<root><br/></root>', { xmlMode: true });
        expect(render(structuredClone(xml))).toBe('<root><br></br></root>');
        expect(render(element('br'), { xmlMode: true })).toBe('<br></br>');
        const svg = htmlnano.parse('<svg><input></input></svg>');
        expect(render(structuredClone(svg))).toBe('<svg><input></input></svg>');
    });

    it('requires quoted XML values even for presence-only attributes and forced removal', async () => {
        const node = element('x', { flag: true, empty: '', id: 'a', title: 'a<b&amp;c' });
        const settings = { xmlMode: true, quoteAllAttributes: false };
        const expected = '<x flag="" empty="" id="a" title="a&lt;b&amp;c"></x>';
        expect(render(node, settings)).toBe(expected);
        const result = await htmlnano.minifyTree([node], {
            preset: {}, processOptions: settings,
            removeAttributeQuotes: { force: true }, minifyCharacterReferences: true
        });
        expect(render(result, settings)).toBe(expected);
        expect(render(result, { quoteAllAttributes: false })).toBe(expected);
    });

    it('protects apostrophes inside single-quoted JSON and keeps plain arrays double-quoted', () => {
        const attrs = { data: `[{"name":"O'Brien"}]`, list: '[1,2]' };
        expect(render(element('br', attrs))).toBe(`<br data='[{"name":"O&#39;Brien"}]' list="[1,2]">`);
    });

    it('agrees with the parser on legacy HTML void elements', () => {
        for (const tag of ['menuitem', 'command', 'isindex']) {
            const input = `<${tag}>x</${tag}>y`;
            expect(render(htmlnano.parse(input))).toBe(input);
        }
        for (const tag of ['basefont', 'bgsound', 'frame', 'keygen']) {
            expect(render(htmlnano.parse(`<${tag}>x`))).toBe(`<${tag}>x`);
        }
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

    it('returns strings with per-call options independent of later edits', async () => {
        const source = '<p id="a">text</p>';
        const [quoted, bare] = await Promise.all([
            htmlnano.minify(source, { preset: {} }),
            htmlnano.minify(source, { preset: {}, removeAttributeQuotes: true })
        ]);
        const tree = htmlnano.parse(quoted);
        expect(render(tree, { quoteAllAttributes: false })).toBe(bare);
        expect(quoted).toBe(source);
        expect(bare).toBe('<p id=a>text</p>');
        tree[0] = element('p', {}, [{ type: 'text', value: 'changed' }]);
        expect(render(tree)).toBe('<p>changed</p>');
        expect(quoted).toBe(source);
    });
});
