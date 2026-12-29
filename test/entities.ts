import { expect } from 'expect';
import { parseFragment, serialize } from 'parse5';
import { decodeAttribute, encodeAttribute, parse, minify, minifyTree, render } from '../dist/index.mjs';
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
            const tree = parse(html, settings);
            expect(tree).toEqual(parse(html));
            expect(render(tree)).toBe(html);
            const config = { preset: {}, processOptions: settings };
            expect(await minify(html, config)).toBe(html);
            await minifyTree(tree, config);
            expect(render(tree)).toBe(html);
            await minifyTree(tree, { ...config, minifyCharacterReferences: true, removeAttributeQuotes: true });
            const shortened = render(tree, { quoteAllAttributes: false });
            expect(serialize(parseFragment(shortened))).toBe(serialize(parseFragment(html)));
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
                const result = await minifyTree(parse('<p title="&amp;quot;"></p>'), { ...options, preset: {}, processOptions: { ...settings, quoteStyle, replaceQuote } });
                const node = parseFragment(render(result, { quoteStyle, replaceQuote })).childNodes[0];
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
        const first = await minifyTree(parse(html), { ...options, preset: {}, processOptions: settings });
        const output = render(first, { quoteAllAttributes: false });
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
        await minifyTree(first, { ...options, preset: {}, processOptions: settings });
        expect(render(first, { quoteAllAttributes: false })).toBe(output);
        expect(await minify(output, { ...options, preset: {}, processOptions: settings })).toBe(output);
    });
});
