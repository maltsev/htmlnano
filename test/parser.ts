import { expect } from 'expect';
import { parse } from '../dist/index.mjs';
import * as htmlnano from '../dist/index.mjs';

describe('htmlnano parser', () => {
    it('preserves an implicit head boundary before a later head', async () => {
        for (const prefix of ['</head>', '<html></HeAd >']) {
            const html = `${prefix}<head title="ignored">x`;
            expect(htmlnano.render(parse(html))).toBe(html);
            expect(await htmlnano.minify(html, { skipConfigLoading: true })).toBe(html);
        }
        expect(parse('<head></head><body></body>')[0].type).toBe('element');
    });

    it('keeps discarded markup from joining text into tags or character references', () => {
        for (const gap of ['<?x>', '<!x>', '</>', '</b>']) {
            expect(htmlnano.render(parse(`<${gap}em>`))).toBe('&lt;em>');
            expect(htmlnano.render(parse(`&am${gap}p;`))).toBe('&amp;amp;');
        }
    });

    it('discards attributes of ignored nested forms', () => {
        const nodes = parse('<form><form title="ignored" hidden><input title="kept"></form>');
        expect(htmlnano.render(nodes)).toBe('<form><input title="kept"></form>');
    });

    it('preserves the next tag name after whitespace in an end tag', () => {
        for (const space of [' ', '\n', '\r\n  ']) {
            const nodes = parse(`<label>x</label${space}><TextArea>y</TextArea>`);
            expect(htmlnano.render(nodes)).toBe('<label>x</label><TextArea>y</TextArea>');
        }
    });

    it('preserves fragments, casing, entity spelling and comment boundaries', () => {
        expect(htmlnano.parse).toBe(parse);
        expect(parse('<!DOCTYPE html>\n<DIV Title="&quot;&amp;">a<!--x-->b&amp;<br></DIV>tail')).toEqual([
            { type: 'doctype', value: '<!DOCTYPE html>' }, { type: 'text', value: '\n' },
            { type: 'element', tag: 'DIV', attrs: { Title: '&quot;&amp;' }, children: [{ type: 'text', value: 'a' }, { type: 'comment', value: 'x' }, { type: 'text', value: 'b&amp;' }, { type: 'element', tag: 'br', attrs: {}, children: [] }] },
            { type: 'text', value: 'tail' }
        ]);
    });

    it('keeps the first attribute and distinguishes absent values from empty strings', () => {
        const nodes = parse('<INPUT A=x a disabled empty="" constructor __proto__=ok>', {
            lowerCaseTags: true,
            lowerCaseAttributeNames: true
        });
        expect(nodes).toStrictEqual([{
            type: 'element',
            tag: 'input', children: [],
            attrs: { a: 'x', disabled: true, empty: '', constructor: true, ['__proto__']: 'ok' }
        }]);
        expect(parse('<input disabled>')).toEqual([{ type: 'element', tag: 'input', children: [], attrs: { disabled: true } }]);
    });

    it('allocates independent children and attributes for empty elements', () => {
        const [first, second] = parse('<div></div><div></div>');
        if (first.type !== 'element' || second.type !== 'element') throw new Error('Expected elements');
        first.attrs.hidden = true;
        first.children.push({ type: 'text', value: 'x' });
        expect(second).toStrictEqual({ type: 'element', tag: 'div', attrs: {}, children: [] });
    });

    it('preserves doctype spelling and identifiers and stores comment bodies verbatim', () => {
        const declaration = '<!DoCtYpE HTML PUBLIC "-//Example//EN" "example.dtd">';
        const input = declaration + '<!----><!-- x -->';
        const nodes = parse(input);
        expect(nodes).toStrictEqual([
            { type: 'doctype', value: declaration },
            { type: 'comment', value: '' },
            { type: 'comment', value: ' x ' }
        ]);
        expect(htmlnano.render(nodes)).toBe(input);
    });

    it('preserves source text even with the legacy decoding option', () => {
        expect(parse('<p>a&amp;b<script>a&amp;b</script></p>', { decodeEntities: true })).toEqual([
            { type: 'element', tag: 'p', attrs: {}, children: [{ type: 'text', value: 'a&amp;b' }, { type: 'element', tag: 'script', attrs: {}, children: [{ type: 'text', value: 'a&amp;b' }] }] }
        ]);
    });

    it('closes foreign integration points without changing HTML slash handling', async () => {
        for (const tag of ['title', 'desc', 'foreignObject']) {
            const input = `<svg><${tag}/><rect width="10" height="10"/></svg>`;
            expect(htmlnano.render(parse(input))).toBe(`<svg><${tag}></${tag}><rect width="10" height="10"></rect></svg>`);
            expect(await htmlnano.minify(input, { minifySvg: false })).toContain(`<${tag} /><rect`);
        }
        expect(htmlnano.render(parse('<math><mi/><mo/></math>'))).toBe('<math><mi></mi><mo></mo></math>');
        expect(htmlnano.render(parse('<svg/><div/>x'))).toBe('<svg></svg><div>x</div>');
        expect(htmlnano.render(parse('<svg><foreignObject><div/>x</foreignObject></svg>')))
            .toBe('<svg><foreignObject><div>x</div></foreignObject></svg>');
    });

    it('keeps style text in HTML when a foreign end tag is out of scope', async () => {
        for (const [outer, inner] of [
            ['svg', 'foreignObject'],
            ['math', 'mtext']
        ]) {
            const start = `<${outer}><${inner}><p>text`;
            const style = '<style>/* <b> */</style>';
            const input = `${start}</${inner}>${style}</${outer}>`;
            expect(await htmlnano.minify(input, { preset: {} })).toBe(`${start}${style}</p></${inner}></${outer}>`);
        }
    });

    it('ends HTML CDATA bogus comments at the first greater-than sign', async () => {
        expect(await htmlnano.minify('<![CDATA[a><!--b]]><b>hidden</b>-->')).toBe('');
        const input = '<![CDATA[a><p title="]]><b>text</b>">x</p>';
        expect(await htmlnano.minify(input)).toBe('<p title="]]><b>text</b>">x</p>');
        expect(await htmlnano.minify('<![CDATA[a><b>visible</b>')).toBe('<b>visible</b>');
        const svg = '<svg><text><![CDATA[a>b]]></text></svg>';
        const script = '<script>f("<![CDATA[")</script>';
        expect(htmlnano.render(parse(svg + script + '<![CDATA[x>y'))).toBe(svg + script + '<!--[CDATA[x-->y');
    });

    it('preserves the scripting-enabled noscript boundary across parsing and minification', async () => {
        const early = '<p><noscript></p><b>fallback</b></noscript>';
        expect(await htmlnano.minify(early)).toBe(early);
        const escaped = String.raw`<noscript><script>f("\x3c/noscript>")</script></noscript>`;
        expect(await htmlnano.minify(escaped)).toBe(escaped);
        for (const tag of ['script', 'style']) {
            const input = `<noscript><${tag}>/* </NoScript > */</${tag}><p title="</noscript>">x</p></noscript>`;
            expect(await htmlnano.minify(input)).toBe(input);
        }
        const normal = '<NoScript><div class=" a   b "></div></NoScript>';
        expect(await htmlnano.minify(normal)).toBe('<NoScript><div class="a b"></div></NoScript>');
    });

    it('preserves CDATA in foreign content while keeping HTML comment semantics', async () => {
        const section = '<![CDATA[A & B]]>';
        const svg = `<svg><text>${section}</text></svg>`;
        const math = `<math><mi>${section}</mi></math>`;
        expect(htmlnano.render(parse(svg + math))).toBe(svg + math);
        expect(await htmlnano.minify(svg + math, { minifySvg: false })).toBe(svg + math);
        expect(await htmlnano.minify(svg)).toContain('A &');
        expect(parse(section)).toEqual([{ type: 'comment', value: '[CDATA[A & B]]' }]);
        expect(htmlnano.render(parse(section, { recognizeCDATA: true }))).toBe(section);
        expect(await htmlnano.minify(`<svg><foreignObject><p>${section}</p></foreignObject></svg>`,
            { preset: {}, removeComments: true })).toBe('<svg><foreignObject><p></p></foreignObject></svg>');
    });

    it('keeps literal fallback text out of element and whitespace transforms', async () => {
        for (const tag of ['IFRAME', 'xmp', 'noembed', 'noframes']) {
            const value = '<input disabled="disabled">  <!-- literal --><b>hello';
            const input = `<${tag}>${value}</${tag}>`;
            expect(parse(input)[0]).toMatchObject({ children: [{ type: 'text', value }] });
            expect(await htmlnano.minify(input + '<input disabled="disabled">')).toBe(input + '<input disabled>');
        }
        const xml = '<iframe><b/></iframe>';
        expect(htmlnano.render(parse(xml, { xmlMode: true }))).toBe('<iframe><b></b></iframe>');
    });

    it('treats the rest of the document as plaintext even with a slash on the start tag', () => {
        const tail = 'a</plaintext></div><!-- literal --><b>  x  </b>';
        const nodes = parse('<div><PLAINTEXT/>' + tail);
        expect(nodes[0]).toMatchObject({
            children: [{ tag: 'PLAINTEXT', children: [{ type: 'text', value: tail }] }]
        });
        expect(htmlnano.render(nodes)).toBe('<div><PLAINTEXT>' + tail);
        expect(htmlnano.render(parse('<div><plaintext>'))).toBe('<div><plaintext>');
    });

    it('keeps closing tags outside HTML plaintext mode', () => {
        const xml = '<root><plaintext>x</plaintext></root>';
        expect(htmlnano.render(parse(xml, { xmlMode: true }))).toBe(xml);
        const svg = '<svg><plaintext>x</plaintext></svg>';
        expect(htmlnano.render(parse(svg))).toBe(svg);
        const siblings = '<div><plaintext></plaintext><b>x</b></div>';
        expect(htmlnano.render(parse('<div><plaintext/><b>x</b></div>', { recognizeSelfClosing: true }))).toBe(siblings);
    });

    it('keeps markup mixed with SVG code during text-only minification', async () => {
        const input = '<svg><script>log(1);<desc>keep</desc></script><style>a { color: red }<!--keep--></style></svg>';
        expect(await htmlnano.minify(input, { preset: {}, minifyJs: true, minifyCss: true })).toBe(input);
    });

    it('supports self-closing tags and CDATA in XML mode', () => {
        expect(parse('<X/><Y><![CDATA[<X>]]></Y>', { xmlMode: true })).toEqual([
            { type: 'element', namespace: 'xml', tag: 'X', attrs: {}, children: [] }, { type: 'element', namespace: 'xml', tag: 'Y', attrs: {}, children: [{ type: 'cdata', value: '<![CDATA[<X>]]>' }] }
        ]);
    });

    it('round-trips XML CDATA without interpreting its contents as markup or entities', async () => {
        const input = '<Y>before<![CDATA[<X>  &copy;]]><![CDATA[]]>after</Y>';
        const options = { xmlMode: true };
        expect(htmlnano.render(parse(input, options))).toBe(input);
        expect(await htmlnano.minify(input, { preset: {}, processOptions: options })).toBe(input);
        expect(await htmlnano.minify(input, { processOptions: options })).toBe(input);
    });

    it('keeps XML CDATA when minifying and merging scripts and styles', async () => {
        const input = '<root><style>a{color:red}</style><style>b{color:red}<![CDATA[c{color:blue}]]></style>'
            + '<script>a();<![CDATA[b();]]></script><script>c();</script></root>';
        const result = await htmlnano.minify(input, { processOptions: { xmlMode: true }, mergeStyles: true, mergeScripts: true });
        expect(result).toBe(input);
    });

    it('retains configured directives and ignores unmatched instructions', () => {
        expect(parse('<?PHP echo 1?><div><!custom x><?skip?></div>', {
            directives: [
                { name: '?php', start: '<', end: '>' },
                { name: /^!custom$/, start: '[', end: ']' }
            ]
        })).toEqual([{ type: 'raw', value: '<?PHP echo 1?>' }, { type: 'element', tag: 'div', attrs: {}, children: [{ type: 'raw', value: '[!custom x]' }] }]);
    });

    it('distinguishes directives from comments with the same body', () => {
        const input = '<!--?php x?--><?php x?><!--custom x--><!custom x>';
        expect(htmlnano.render(parse(input, {
            directives: [{ name: '?php', start: '<', end: '>' }]
        }))).toBe('<!--?php x?--><?php x?><!--custom x-->');
    });

    it('counts CR, LF and CRLF as one line break each', () => {
        const nodes = parse('a\rb\nc\r\n<br>', { sourceLocations: true });
        expect(nodes[1]).toMatchObject({
            location: { start: { line: 4, column: 1 }, end: { line: 4, column: 4 } }
        });
    });

    it('tracks inclusive positions for implied, explicit, void and EOF closes', () => {
        const nodes = parse('<ul>\n<li>a<li>b</ul><br>\n<p>x', { sourceLocations: true });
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
