import { expect } from 'expect';
import { minifyTree, parse, minify, render } from '../dist/index.mjs';
import type { HtmlElement, HtmlnanoOptions, ProcessOptions } from '../dist/index.mjs';
import { attributeKey, getTagName, lookupAttributes, setNames } from '../src/names.ts';

describe('element and attribute names', () => {
    const lowercase = { lowerCaseTags: true, lowerCaseAttributeNames: true };

    // XML parsing supplies the original, case-distinct keys to the AST entry point.
    async function checkBoth(input: string, expected: string, options: HtmlnanoOptions, settings: ProcessOptions = {}) {
        const supplied = structuredClone(parse(input, { xmlMode: true }));
        expect(await minify(input, { ...options, preset: {}, processOptions: settings })).toBe(expected);
        expect(render(await minifyTree(supplied, { ...options, preset: {}, processOptions: settings }))).toBe(expected);
    }

    it('refreshes lookup keys when a supplied node changes namespace or attributes', () => {
        const node: HtmlElement = {
            type: 'element', tag: 'ScRiPt', children: [],
            attrs: { TYPE: 'application&#47;json', type: 'text/javascript', ASYNC: true }
        };
        setNames(node, 'html');
        expect(lookupAttributes(node, true)).toEqual({ type: 'application/json', async: true });
        expect(node.attrs).toEqual({ TYPE: 'application&#47;json', ASYNC: true });
        expect(attributeKey(node, 'type')).toBe('TYPE');

        setNames(node, 'xml');
        expect(getTagName(node)).toBe('ScRiPt');
        expect(attributeKey(node, 'type')).toBe('type');
        expect(lookupAttributes(node)).toBe(node.attrs);

        node.attrs = { Type: 'module', type: 'text/javascript' };
        setNames(node, 'html', true, true);
        expect(node.tag).toBe('script');
        expect(node.attrs).toEqual({ type: 'module' });
        expect(attributeKey(node, 'type')).toBe('type');
    });

    it('matches HTML end tags, implied closes and voids independently of spelling', () => {
        expect(render(parse('<DiV><BR>x</div><P>one<p>two'))).toBe('<DiV><BR>x</DiV><P>one</P><p>two</p>');
    });

    it('uses the first HTML spelling and value before tree passes and visitors', async () => {
        const input = '<FoRm MeThOd="GET" method="post"><BuTToN TYPE="submit" type="button">x</BuTToN></FoRm>';
        await checkBoth(input, '<FoRm MeThOd="GET"><BuTToN TYPE="submit">x</BuTToN></FoRm>', {});
        await checkBoth(input, '<FoRm MeThOd="get"><BuTToN TYPE="submit">x</BuTToN></FoRm>', { normalizeAttributeValues: true });
        await checkBoth(input, '<FoRm><BuTToN>x</BuTToN></FoRm>', { removeRedundantAttributes: true, sortAttributes: true });
    });

    it('handles boolean duplicates, prototype keys and non-ASCII letters safely', async () => {
        const input = '<X-Ä __PROTO__ __proto__="later" constructor="first" CONSTRUCTOR="last" Ä="1" ä="2"></X-Ä>';
        const attrs = { __PROTO__: true, ['__proto__']: 'later', constructor: 'first', CONSTRUCTOR: 'last', Ä: '1', ä: '2' } as const;
        const node: HtmlElement = { type: 'element', tag: 'X-Ä', attrs, children: [] };
        for (const source of [parse(input, lowercase), [node]]) {
            const result = await minifyTree(source, { preset: {}, processOptions: lowercase, normalizeAttributeValues: true });
            expect(result).toStrictEqual([{
                type: 'element', tag: 'x-Ä', children: [],
                attrs: { ['__proto__']: true, constructor: 'first', Ä: '1', ä: '2' }
            }]);
        }
    });

    it('retains case-sensitive XML names even when HTML lowercasing is requested', async () => {
        const xml = '<INPUT TYPE="text" Class=" a   b " A="one" a="two"><SCRIPT type="application/json"> [ 1 ] </SCRIPT></INPUT>';
        await checkBoth(xml, xml, { removeRedundantAttributes: true, collapseAttributeWhitespace: true, minifyJson: true },
            { ...lowercase, xmlMode: true });
    });

    it('preserves SVG names and switches back to HTML inside integration points', async () => {
        const input = '<svg viewBox="first" viewbox="second"><linearGradient gradientUnits="x"></linearGradient>'
            + '<foreignObject><DIV CLASS=" a   b " class="later"><svg viewBox="nested"></svg></DIV></foreignObject>'
            + '<desc><B CLASS=" a  b "></B></desc></svg>';
        await checkBoth(input, input.replace(' class="later"', '').replace(' viewbox="second"', ''), {});
        await checkBoth(input, '<svg viewBox="first"><linearGradient gradientUnits="x"></linearGradient>'
        + '<foreignObject><div class="a b"><svg viewBox="nested"></svg></div></foreignObject>'
        + '<desc><b class="a b"></b></desc></svg>', { collapseAttributeWhitespace: true }, lowercase);
    });

    it('discards later foreign attributes before removing empty values', async () => {
        for (const tag of ['svg', 'math']) {
            await checkBoth(`<${tag}><a onfocus="" ONFOCUS="later"></a></${tag}>`, `<${tag}><a></a></${tag}>`, {
                removeEmptyAttributes: true
            });
        }
    });

    it('distinguishes MathML text exceptions and annotation encodings', async () => {
        const input = '<math definitionURL="x"><mtext><mglyph Alt="x"></mglyph><B CLASS=" a  b "></B></mtext>'
            + '<annotation-xml encoding="TEXT&#47;HTML"><DIV ID="x"></DIV></annotation-xml>'
            + '<annotation-xml encoding="text/plain"><Mi ID="x"></Mi></annotation-xml></math>';
        await checkBoth(input, input.replace('<B CLASS=" a  b "></B>', '<b class="a b"></b>')
            .replace('<DIV ID="x"></DIV>', '<div id="x"></div>'), { collapseAttributeWhitespace: true }, lowercase);
    });

    it('uses source keys for CSS edits and respects mixed-case type and integrity guards', async () => {
        const input = '<STYLE TYPE="text/plain">a { color: red }</STYLE><STYLE InTeGrItY="x">b { color: red }</STYLE>'
            + '<STYLE>c { color: red }</STYLE><P StYlE="color: red"></P>';
        await checkBoth(input, input.replace('c { color: red }', 'c{color:red}').replace('="color: red"', '="color:red"'), { minifyCss: true });
    });

    it('keeps prototype keys in script and style merge comparisons', async () => {
        const input = '<script __proto__="a">a()</script><script __proto__="b">b()</script>'
            + '<style __proto__="a">a{}</style><style __proto__="b">b{}</style>';
        await checkBoth(input, input, { mergeScripts: true, mergeStyles: true });
    });
});
