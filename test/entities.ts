import { expect } from 'expect';
import { parseFragment, serialize } from 'parse5';
import { decodeAttribute, encodeAttribute, parser, process as minify, render } from '../dist/index.mjs';
import type { HtmlnanoOptions } from '../dist/index.mjs';

describe('source-encoded trees', () => {
    const settings = { decodeEntities: true };

    for (const html of [
        '<p>&lt;b&gt;</p>',
        '<p title="&amp;quot;"></p>',
        '<p title="&quot; &amp;amp; &#38;copy; &notit; a&b">a & b &amp;lt; &#38;#60;</p>',
        '<textarea>&lt;/textarea&gt; &amp;quot; <b></textarea><title>&amp;lt;</title>',
        '<script>if (a < b && c) log("&lt; &amp;quot;")</script><style>a{content:"&amp;"}</style>'
    ]) {
        it(`round-trips ${html}`, async () => {
            const tree = parser(html, settings);
            expect(tree).toEqual(parser(html));
            expect(render(tree)).toBe(html);
            for (const input of [html, tree]) {
                const result = await minify(input, {}, {}, settings);
                expect(result.html).toBe(html);
                const shortened = await minify(result.tree, { minifyCharacterReferences: true, removeAttributeQuotes: true }, {}, settings);
                expect(serialize(parseFragment(shortened.html))).toBe(serialize(parseFragment(html)));
            }
        });
    }

    it('lets custom modules edit a supplied attribute once under every delimiter', async () => {
        const value = `"' onmouseover="x &quot; &#34; & a\rb`;
        const options: HtmlnanoOptions = {
            custom(tree, _options, context) {
                expect(context.parserOptions.decodeEntities).toBe(false);
                const node = tree[0];
                if (node.type !== 'element' || typeof node.attrs.title !== 'string') throw new Error('Expected title');
                expect(decodeAttribute(node.attrs.title)).toBe('&quot;');
                node.attrs.title = encodeAttribute(value);
            }
        };
        for (const quoteStyle of [undefined, 0, 1, 2] as const) {
            for (const replaceQuote of [true, false]) {
                const result = await minify(parser('<p title="&amp;quot;"></p>'), options, {}, { ...settings, quoteStyle, replaceQuote });
                const node = parseFragment(result.html).childNodes[0];
                if (!('attrs' in node)) throw new Error('Expected element');
                expect(node.attrs).toEqual([{ name: 'title', value }]);
            }
        }
    });

    it('preserves nested references through URL, JS and CSS edits in reused template trees', async () => {
        const html = '<template><a href="https://example.com/a&amp;quot;" onclick="return &quot;&amp;quot;&quot;"'
            + ' style="content: &quot;&amp;quot;&quot;; color: red">&lt;b&gt;</a></template>';
        const options = {
            minifyHtmlTemplate: true, minifyUrls: 'https://example.com/', minifyJs: true,
            minifyCss: true, minifyCharacterReferences: true, removeAttributeQuotes: true
        };
        const first = await minify(html, options, {}, settings);
        const output = first.html;
        const template = parseFragment(output).childNodes[0];
        if (!('content' in template)) throw new Error('Expected template');
        const link = template.content.childNodes[0];
        if (!('attrs' in link)) throw new Error('Expected link');
        expect(link.attrs).toEqual([
            { name: 'href', value: 'a&quot;' },
            { name: 'onclick', value: 'return"&quot;";' },
            { name: 'style', value: 'content:"&quot;";color:red' }
        ]);
        expect(serialize(link)).toBe('&lt;b&gt;');
        expect((await minify(first.tree, options, {}, settings)).html).toBe(output);
        expect((await minify(output, options, {}, settings)).html).toBe(output);
    });
});
