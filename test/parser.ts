import { expect } from 'expect';
import { parser } from '../dist/index.mjs';
import * as htmlnano from '../dist/index.mjs';

describe('htmlnano parser', () => {
    it('preserves fragments, casing, entity spelling and comment boundaries', () => {
        expect(htmlnano.parser).toBe(parser);
        expect(parser('<!DOCTYPE html>\n<DIV Title="&quot;&amp;">a<!--x-->b&amp;<br></DIV>tail')).toEqual([
            { type: 'doctype', value: '<!DOCTYPE html>' }, { type: 'text', value: '\n' },
            { type: 'element', tag: 'DIV', attrs: { Title: '"&amp;' }, children: [{ type: 'text', value: 'a' }, { type: 'comment', value: 'x' }, { type: 'text', value: 'b&amp;' }, { type: 'element', tag: 'br', attrs: {}, children: [] }] },
            { type: 'text', value: 'tail' }
        ]);
    });

    it('keeps the first attribute and distinguishes absent values from empty strings', () => {
        const nodes = parser('<INPUT A=x a disabled empty="" constructor __proto__=ok>', {
            lowerCaseTags: true,
            lowerCaseAttributeNames: true
        });
        expect(nodes).toStrictEqual([{
            type: 'element',
            tag: 'input', children: [],
            attrs: { a: 'x', disabled: true, empty: '', constructor: true, ['__proto__']: 'ok' }
        }]);
        expect(parser('<input disabled>')).toEqual([{ type: 'element', tag: 'input', children: [], attrs: { disabled: true } }]);
    });

    it('allocates independent children and attributes for empty elements', () => {
        const [first, second] = parser('<div></div><div></div>');
        if (first.type !== 'element' || second.type !== 'element') throw new Error('Expected elements');
        first.attrs.hidden = true;
        first.children.push({ type: 'text', value: 'x' });
        expect(second).toStrictEqual({ type: 'element', tag: 'div', attrs: {}, children: [] });
    });

    it('preserves doctype spelling and identifiers and stores comment bodies verbatim', () => {
        const declaration = '<!DoCtYpE HTML PUBLIC "-//Example//EN" "example.dtd">';
        const input = declaration + '<!----><!-- x -->';
        const nodes = parser(input);
        expect(nodes).toStrictEqual([
            { type: 'doctype', value: declaration },
            { type: 'comment', value: '' },
            { type: 'comment', value: ' x ' }
        ]);
        expect(htmlnano.render(nodes)).toBe(input);
    });

    it('joins decoded text within elements and keeps raw script text intact', () => {
        expect(parser('<p>a&amp;b<script>a&amp;b</script></p>', { decodeEntities: true })).toEqual([
            { type: 'element', tag: 'p', attrs: {}, children: [{ type: 'text', value: 'a&b' }, { type: 'element', tag: 'script', attrs: {}, children: [{ type: 'text', value: 'a&amp;b' }] }] }
        ]);
    });

    it('supports self-closing tags and CDATA in XML mode', () => {
        expect(parser('<X/><Y><![CDATA[<X>]]></Y>', { xmlMode: true })).toEqual([
            { type: 'element', tag: 'X', attrs: {}, children: [] }, { type: 'element', tag: 'Y', attrs: {}, children: [{ type: 'cdata', value: '<![CDATA[<X>]]>' }] }
        ]);
    });

    it('round-trips XML CDATA without interpreting its contents as markup or entities', async () => {
        const input = '<Y>before<![CDATA[<X>  &copy;]]><![CDATA[]]>after</Y>';
        const options = { xmlMode: true };
        expect(htmlnano.render(parser(input, options))).toBe(input);
        expect((await htmlnano.process(input, {}, {}, options)).html).toBe(input);
        expect((await htmlnano.process(input, {}, undefined, options)).html).toBe(input);
    });

    it('keeps XML CDATA when minifying and merging scripts and styles', async () => {
        const input = '<root><style>a{color:red}</style><style>b{color:red}<![CDATA[c{color:blue}]]></style>'
            + '<script>a();<![CDATA[b();]]></script><script>c();</script></root>';
        const result = await htmlnano.process(input, { mergeStyles: true, mergeScripts: true }, undefined, { xmlMode: true });
        expect(result.html).toBe(input);
    });

    it('retains configured directives and ignores unmatched instructions', () => {
        expect(parser('<?PHP echo 1?><div><!custom x><?skip?></div>', {
            directives: [
                { name: '?php', start: '<', end: '>' },
                { name: /^!custom$/, start: '[', end: ']' }
            ]
        })).toEqual([{ type: 'raw', value: '<?PHP echo 1?>' }, { type: 'element', tag: 'div', attrs: {}, children: [{ type: 'raw', value: '[!custom x]' }] }]);
    });

    it('tracks inclusive positions for implied, explicit, void and EOF closes', () => {
        const nodes = parser('<ul>\n<li>a<li>b</ul><br>\n<p>x', { sourceLocations: true });
        expect(nodes).toEqual([
            {
                type: 'element',
                tag: 'ul', attrs: {},
                location: { start: { line: 1, column: 1 }, end: { line: 2, column: 15 } },
                children: [
                    { type: 'text', value: '\n' },
                    { type: 'element', tag: 'li', attrs: {}, children: [{ type: 'text', value: 'a' }], location: { start: { line: 2, column: 1 }, end: { line: 2, column: 5 } } },
                    { type: 'element', tag: 'li', attrs: {}, children: [{ type: 'text', value: 'b' }], location: { start: { line: 2, column: 6 }, end: { line: 2, column: 10 } } }
                ]
            },
            { type: 'element', tag: 'br', attrs: {}, children: [], location: { start: { line: 2, column: 16 }, end: { line: 2, column: 19 } } },
            { type: 'text', value: '\n' },
            { type: 'element', tag: 'p', attrs: {}, children: [{ type: 'text', value: 'x' }], location: { start: { line: 3, column: 1 }, end: { line: 3, column: 4 } } }
        ]);
    });
});
