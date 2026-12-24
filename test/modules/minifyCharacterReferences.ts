import { init } from '../htmlnano.ts';
import safePreset from '../../dist/presets/safe.mjs';
import maxPreset from '../../dist/presets/max.mjs';
import * as htmlnano from '../../dist/index.mjs';
import { expect } from 'expect';
import { parseFragment } from 'parse5';

describe('minifyCharacterReferences', () => {
    for (const preset of [{}, safePreset]) {
        it(`should preserve raw-text descendants during concurrent runs with ${preset === safePreset ? 'the safe preset' : 'only character reference minification'}`, async () => {
            const options = {
                preset,
                skipConfigLoading: true,
                minifyCharacterReferences: true
            };
            async function run(html: string) {
                const tree = htmlnano.parse(html);
                const result = await htmlnano.minifyTree(tree, options);
                return htmlnano.render(result);
            }
            const source = '<iframe><b title="&lt;/iframe&gt;&lt;script&gt;alert(1)&lt;/script&gt;"></b></iframe>';

            for (let batch = 0; batch < 10; batch++) {
                const results = await Promise.all([
                    run(source),
                    run('<p>&copy;</p>'),
                    run(source)
                ]);

                for (const result of [results[0], results[2]]) {
                    expect(result).toContain('&lt;/iframe&gt;&lt;script&gt;');
                    expect(parseFragment(result).childNodes.map(node => node.nodeName)).toEqual(['iframe']);
                }
                expect(results[1]).toBe('<p>©</p>');
            }
        });
    }

    for (const preset of [safePreset, maxPreset]) {
        for (const suffix of ['#topic=1', '#xno-digits', '#']) {
            for (const reference of ['&amp;', '&#38;', '&#x26;']) {
                it(`should preserve URL values without numeric-reference errors before ${suffix}`, async () => {
                    const input = `<a href="https://example.com/?hl=en${reference}${suffix}">Content</a>`;
                    const html = await htmlnano.minify(input, { preset, skipConfigLoading: true });
                    const errors: string[] = [];
                    parseFragment(html, { onParseError: error => errors.push(error.code) });
                    expect(errors).toEqual([]);
                    expect(parseFragment(html)).toEqual(parseFragment(input));
                    expect(html).toContain(reference + suffix);
                });
            }
        }
    }

    it('should retain encoded ampersands before invalid numeric references in text and data attributes', () => {
        const input = '<p data-url="&amp;#topic=1">&amp;#topic=1 &amp;#x &amp;#;</p>';
        return init(input, input, { minifyCharacterReferences: true });
    });

    const options = {
        minifyCharacterReferences: safePreset.minifyCharacterReferences
    };

    const maxOptions = {
        minifyCharacterReferences: maxPreset.minifyCharacterReferences
    };

    it('decodes references in fragment text alongside elements', () => {
        return init('&copy;<b>&copy;</b>&#8212;&lt;', '©<b>©</b>—&lt;', options);
    });

    it('preserves root text after a nested plaintext element', () => {
        const tail = '<div><plaintext>&copy;</plaintext></div>&copy;';
        return init('&copy;' + tail, '©' + tail, options);
    });

    it('should decode named references in text', () => {
        return init(
            '<p>&mdash;&hellip;&copy;&nbsp;end</p>',
            '<p>—…© end</p>',
            options
        );
    });

    it('should decode decimal numeric references in text', () => {
        return init(
            '<p>&#8212;&#169;</p>',
            '<p>—©</p>',
            options
        );
    });

    it('should decode hexadecimal numeric references in text', () => {
        return init(
            '<p>&#x2014;&#X2026;</p>',
            '<p>—…</p>',
            options
        );
    });

    it('should decode references in attribute values', () => {
        return init(
            '<a title="a&mdash;b&#8212;c&#x2014;d">x</a>',
            '<a title="a—b—c—d">x</a>',
            options
        );
    });

    it('should decode &gt; and &quot; but NOT &lt; in text', () => {
        return init(
            '<p>a &gt; b &quot;c&quot;, &apos;d&apos; &lt; e</p>',
            '<p>a > b "c", \'d\' &lt; e</p>',
            options
        );
    });

    it('should NOT decode numeric references that map to "<" in text', () => {
        return init(
            '<p>&#60;&#x3C;</p>',
            '<p>&#60;&#x3C;</p>',
            options
        );
    });

    it('should decode &lt; and &gt; in attribute values', () => {
        return init(
            '<a title="a&lt;b&gt;c">x</a>',
            '<a title="a<b>c">x</a>',
            options
        );
    });

    it('keeps short numeric references when escaping would expand them', () => {
        return init(
            '<a title="&#39;&apos;&#x27;&quot;&#34;">x</a>',
            '<a title="\'\'\'&quot;&#34;">x</a>',
            options
        );
    });

    it('should decode &amp; in URL query strings', () => {
        return init(
            '<a href="/search?q=1&amp;page=2&amp;sort=asc">x</a>',
            '<a href="/search?q=1&page=2&sort=asc">x</a>',
            options
        );
    });

    it('should NOT decode &amp; into an ambiguous ampersand', () => {
        return init(
            '<p>&amp;copy; &amp;copy &amp;#169; &amp;amp;</p>',
            '<p>&amp;copy; &amp;copy &amp;#169; &amp;amp;</p>',
            options
        );
    });

    it('should follow the attribute rule for semicolon-less references', () => {
        // "&copy=" is a character reference in text, but not in an attribute value
        return init(
            '<a href="?x&amp;copy=1" title="x&amp;copy=1">a&amp;copy=1</a>',
            '<a href="?x&copy=1" title="x&copy=1">a&amp;copy=1</a>',
            options
        );
    });

    it('should keep &amp; at the end of a text node, but decode it in an attribute value', () => {
        return init(
            '<a title="a&amp;">b&amp;</a>',
            '<a title="a&">b&amp;</a>',
            options
        );
    });

    it('should keep the whole string when a decoded "&" would combine with a neighbour', () => {
        // "&amp;no" is unambiguous on its own, but "&#116;" decodes into "t",
        // which would turn the result into "&not;"
        return init(
            '<p>&amp;no&#116;;</p>',
            '<p>&amp;no&#116;;</p>',
            options
        );
    });

    it('should keep double-encoded references intact ("&amp;mdash;" stays)', () => {
        return init(
            '<p>&amp;mdash;</p>',
            '<p>&amp;mdash;</p>',
            options
        );
    });

    for (const moduleOptions of [true, { decodeAll: true }]) {
        for (const value of ['&co&#112;y;', '&#6&#48;;', '&#x6&#48;;', '&copy&#59;']) {
            it(`should not complete an existing reference in ${value} with ${JSON.stringify(moduleOptions)}`, () => {
                const source = `<p title="${value}">${value}</p>`;
                return init(source, source, { minifyCharacterReferences: moduleOptions });
            });
        }

        it(`should not create a javascript URL by completing a reference with ${JSON.stringify(moduleOptions)}`, () => {
            const source = '<a href="jav&#x&#54;&#49;;script:alert(1)">x</a>';
            return init(source, source, { minifyCharacterReferences: moduleOptions });
        });
    }

    it('should not touch <script> content', () => {
        return init(
            '<script>var a = "&mdash;&copy;";</script>',
            '<script>var a = "&mdash;&copy;";</script>',
            options
        );
    });

    it('should not touch <style> content', () => {
        return init(
            '<style>a::after{content:"&mdash;"}</style>',
            '<style>a::after{content:"&mdash;"}</style>',
            options
        );
    });

    it('should not touch <textarea> content', () => {
        return init(
            '<textarea>&mdash;&copy;</textarea>',
            '<textarea>&mdash;&copy;</textarea>',
            options
        );
    });

    for (const moduleOptions of [true, { decodeAll: true }]) {
        for (const tag of ['script', 'style', 'textarea', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript']) {
            for (const spelling of [tag, tag.toUpperCase()]) {
                it(`should preserve all content of <${spelling}> with ${JSON.stringify(moduleOptions)}`, () => {
                    const protectedContent = '<span title="&copy;">&copy;&#39;&quot;&gt;</span>';
                    return init(
                        `<${spelling} title="&copy;">${protectedContent}</${spelling}><p>&copy;</p>`,
                        `<${spelling} title="©">${protectedContent}</${spelling}><p>©</p>`,
                        { minifyCharacterReferences: moduleOptions }
                    );
                });
            }
        }

        it(`should not introduce a script through raw-text descendants with ${JSON.stringify(moduleOptions)}`, () => {
            const source = '<iframe><span title="&lt;/iframe&gt;&lt;script&gt;alert(1)&lt;/script&gt;">&copy;</span></iframe>';
            return init(source, source, { minifyCharacterReferences: moduleOptions });
        });

        it(`should preserve everything after <plaintext> with ${JSON.stringify(moduleOptions)}`, () => {
            return init(
                '<div><plaintext title="&copy;">&copy;</plaintext><p title="&copy;">&copy;</p></div><p>&copy;</p>',
                '<div><plaintext title="©">&copy;</plaintext><p title="&copy;">&copy;</p></div><p>&copy;</p>',
                { minifyCharacterReferences: moduleOptions }
            );
        });

        it(`should preserve text siblings after <plaintext> with ${JSON.stringify(moduleOptions)}`, () => {
            return init(
                '<div title="&copy;"><plaintext>&copy;</plaintext>&copy;<span>&copy;</span></div>',
                '<div title="©"><plaintext>&copy;</plaintext>&copy;<span>&copy;</span></div>',
                { minifyCharacterReferences: moduleOptions }
            );
        });

        it(`should not treat <plaintext> inside raw text as an element with ${JSON.stringify(moduleOptions)}`, () => {
            return init(
                '<iframe><plaintext>&copy;</plaintext></iframe><p>&copy;</p>',
                '<iframe><plaintext>&copy;</plaintext></iframe><p>©</p>',
                { minifyCharacterReferences: moduleOptions }
            );
        });
    }

    it('should leave unknown named references untouched', () => {
        return init(
            '<p>&fake;&notanentity;</p>',
            '<p>&fake;&notanentity;</p>',
            options
        );
    });

    it('should leave references without a trailing semicolon untouched', () => {
        return init(
            '<p>&mdash &copy</p>',
            '<p>&mdash &copy</p>',
            options
        );
    });

    it('should leave out-of-range / control numeric references untouched', () => {
        return init(
            '<p>&#0;&#1;&#x7F;&#xD800;&#x110000;</p>',
            '<p>&#0;&#1;&#x7F;&#xD800;&#x110000;</p>',
            options
        );
    });

    it('should preserve carriage-return references while decoding other references', () => {
        return init(
            '<p title="a&#13;b&#xD;\n&copy;">a&#13;b&#xD;\n&copy;</p>',
            '<p title="a&#13;b&#xD;\n©">a&#13;b&#xD;\n©</p>',
            options
        );
    });

    for (const reference of ['&#10;', '&#xA;', '&NewLine;']) {
        it(`should not merge ${reference} with a preceding literal carriage return`, () => {
            const source = `<p title="a\r${reference}b">a\r${reference}b</p>`;
            return init(source, source, maxOptions);
        });
    }

    it('should decode line-feed references without a preceding carriage return', () => {
        return init(
            '<p title="a&#10;b&#xA;c&NewLine;d">a&#10;b&#xA;c&NewLine;d</p>',
            '<p title="a\nb\nc\nd">a\nb\nc\nd</p>',
            maxOptions
        );
    });

    it('escapes apostrophes when single quotes save more bytes', () => {
        return init(
            '<div data-config="{&quot;a&quot;:&#39;b&#39;}">x</div>',
            '<div data-config=\'{"a":&#39;b&#39;}\'>x</div>',
            options
        );
    });

    it('should leave attribute values without references untouched', () => {
        return init(
            '<div title="it\'s" data-list="[ 1, 2 ]" data-config="{ \'a\': \'b\' }">x</div>',
            '<div title="it\'s" data-list="[ 1, 2 ]" data-config="{ \'a\': \'b\' }">x</div>',
            options
        );
    });

    it('should keep apostrophe references when attributes are single-quoted', () => {
        return init(
            '<a title="it&#39;s &mdash; here">x</a>',
            '<a title=\'it&#39;s — here\'>x</a>',
            options,
            { quoteStyle: 1 }
        );
    });

    it('should keep values with "\'", "<" and ">" quoted for removeAttributeQuotes', () => {
        return init(
            '<a title="it&#39;s" data-a="a&lt;b" data-b="a&gt;b" href="/a&amp;b">x</a>',
            '<a title="it\'s" data-a="a<b" data-b="a>b" href=/a&b>x</a>',
            { ...options, removeAttributeQuotes: true }
        );
    });

    it('should be idempotent', () => {
        const source = '<p title="&mdash;">&hellip;&amp;x&copy;&#8212;</p>';
        const expected = '<p title="—">…&x©—</p>';
        return init(source, expected, options).then(() =>
            init(expected, expected, options)
        );
    });

    it('should not decode unknown named references even with decodeAll', () => {
        return init(
            '<p>&fake;&notanentity;</p>',
            '<p>&fake;&notanentity;</p>',
            maxOptions
        );
    });

    it('should decode the full named reference table with decodeAll', () => {
        return init(
            '<p>&hearts;&NestedGreaterGreater;&Aring;&Longleftrightarrow;</p>',
            '<p>♥≫Å⟺</p>',
            maxOptions
        );
    });

    it('should not decode the full table without decodeAll', () => {
        return init(
            '<p>&hearts;&Aring;</p>',
            '<p>&hearts;&Aring;</p>',
            options
        );
    });

    it('should still protect syntax characters with decodeAll', () => {
        return init(
            '<a title="&amp;quot;&quot;">&lt;&amp;lt;</a>',
            `<a title='&amp;quot;"'>&lt;&amp;lt;</a>`,
            maxOptions
        );
    });
    it('should not decode references inside comments', () => {
        return init(
            '<div><!-- keep x --&gt; y -->text</div>',
            '<div><!-- keep x --&gt; y -->text</div>',
            options
        );
    });

    it('should not decode references inside comments with decodeAll', () => {
        return init(
            '<div><!-- keep x --&gt; y -->text</div>',
            '<div><!-- keep x --&gt; y -->text</div>',
            maxOptions
        );
    });

    it('should keep escaped ampersands inside comments', () => {
        return init(
            '<div><!-- a &amp;b --></div>',
            '<div><!-- a &amp;b --></div>',
            options
        );
    });

    it('should not break conditional comments with the safe preset', () => {
        return init(
            '<div><!--[if IE]>x --&gt; y<![endif]-->text</div>',
            '<div><!--[if IE]>x --&gt; y<![endif]-->text</div>',
            safePreset
        );
    });
});
