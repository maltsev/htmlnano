import { expect } from 'expect';
import htmlnano, { parser } from '../dist/index.mjs';

describe('htmlnano parser', () => {
    it('preserves fragments, casing, entity spelling and comment boundaries', () => {
        expect(htmlnano.parser).toBe(parser);
        expect(parser('<!DOCTYPE html>\n<DIV Title="&quot;&amp;">a<!--x-->b&amp;<br></DIV>tail')).toEqual([
            '<!DOCTYPE html>', '\n',
            { tag: 'DIV', attrs: { Title: '"&amp;' }, content: ['a', '<!--x-->', 'b&amp;', { tag: 'br' }] },
            'tail'
        ]);
    });

    it('keeps the first attribute and distinguishes absent values from empty strings', () => {
        const nodes = parser('<INPUT A=x a disabled empty="" constructor __proto__=ok>', {
            lowerCaseTags: true,
            lowerCaseAttributeNames: true,
            recognizeNoValueAttribute: true
        });
        expect(nodes).toStrictEqual([{
            tag: 'input',
            attrs: { a: 'x', disabled: true, empty: '', constructor: true, ['__proto__']: 'ok' }
        }]);
        expect(parser('<input disabled>')).toEqual([{ tag: 'input', attrs: { disabled: '' } }]);
    });

    it('joins decoded text within elements and keeps raw script text intact', () => {
        expect(parser('<p>a&amp;b<script>a&amp;b</script></p>', { decodeEntities: true })).toEqual([
            { tag: 'p', content: ['a&b', { tag: 'script', content: ['a&amp;b'] }] }
        ]);
    });

    it('supports self-closing tags and CDATA in XML mode', () => {
        expect(parser('<X/><Y><![CDATA[<X>]]></Y>', { xmlMode: true })).toEqual([
            { tag: 'X' }, { tag: 'Y', content: ['<X>'] }
        ]);
    });

    it('retains configured directives and ignores unmatched instructions', () => {
        expect(parser('<?PHP echo 1?><div><!custom x><?skip?></div>', {
            directives: [
                { name: '?php', start: '<', end: '>' },
                { name: /^!custom$/, start: '[', end: ']' }
            ]
        })).toEqual(['<?PHP echo 1?>', { tag: 'div', content: ['[!custom x]'] }]);
    });

    it('tracks inclusive positions for implied, explicit, void and EOF closes', () => {
        const nodes = parser('<ul>\n<li>a<li>b</ul><br>\n<p>x', { sourceLocations: true });
        expect(nodes).toEqual([
            {
                tag: 'ul',
                location: { start: { line: 1, column: 1 }, end: { line: 2, column: 15 } },
                content: [
                    '\n',
                    { tag: 'li', content: ['a'], location: { start: { line: 2, column: 1 }, end: { line: 2, column: 5 } } },
                    { tag: 'li', content: ['b'], location: { start: { line: 2, column: 6 }, end: { line: 2, column: 10 } } }
                ]
            },
            { tag: 'br', location: { start: { line: 2, column: 16 }, end: { line: 2, column: 19 } } },
            '\n',
            { tag: 'p', content: ['x'], location: { start: { line: 3, column: 1 }, end: { line: 3, column: 4 } } }
        ]);
    });
});
