import { expect } from 'expect';
import { parseFragment } from 'parse5';
import { init } from '../htmlnano.ts';
import { minify, minifyTree, render } from '../../dist/index.mjs';
import safePreset from '../../dist/presets/safe.mjs';
import type { HtmlnanoOptions } from '../../dist/index.mjs';

describe('minifyJson', () => {
    const options = {
        minifyJson: safePreset.minifyJson
    };

    it('concatenates split JSON tokens without inserting spaces', async () => {
        const tree = await minifyTree([{
            type: 'element', tag: 'script', attrs: { type: 'application/json' },
            children: [{ type: 'text', value: '[ 1' }, { type: 'text', value: '23 ]' }]
        }], { preset: {}, skipConfigLoading: true, minifyJson: true });
        expect(render(tree)).toBe('<script type="application/json">[123]</script>');
    });

    it('should minify JSON inside <script> tags with JSON mime type', () => {
        return init(
            `<script type="application/json">
                {
                    "test": 5
                }
             </script>
             <script type="application/ld+json">
                {
                    "test": 6
                }
             </script>`,

            `<script type="application/json">{"test":5}</script>
             <script type="application/ld+json">{"test":6}</script>`,
            options
        );
    });

    it('should minify JSON with mime parameters', () => {
        return init(
            `<script type="application/json; charset=utf-8">
                {
                    "test": 7
                }
             </script>`,

            '<script type="application/json; charset=utf-8">{"test":7}</script>',
            options
        );
    });

    it('should minify JSON with mixed case +json mime type', () => {
        return init(
            `<script type="Application/LD+JSON; charset=UTF-8">
                {
                    "test": 8
                }
             </script>`,

            '<script type="Application/LD+JSON; charset=UTF-8">{"test":8}</script>',
            options
        );
    });

    it('should recognize uppercase script tags and attribute names', () => {
        return init(
            '<SCRIPT TYPE="application/json"> { "test": 5 } </SCRIPT>',
            '<SCRIPT TYPE="application/json">{"test":5}</SCRIPT>',
            options
        );
    });

    it('should leave non-script elements with JSON MIME types untouched', () => {
        const html = '<div type="application/json"> { "text": "hello world" } </div>'
            + '<textarea type="application/ld+json"> { "text": "&lt;" } </textarea>';
        return init(html, html, options);
    });

    it('should skip JSON inside <script> tags with SRI', () => {
        const fixtures = `<script type="application/json" integrity="example">
                {
                    "test": 5
                }
             </script>
             <script type="application/ld+json" integrity="example">
                {
                    "test": 6
                }
             </script>`;

        return init(
            fixtures,
            fixtures,
            options
        );
    });

    it('should skip <script> tags with non-JSON mime type', () => {
        return init(
            '<script>{"test": 5}</script>',
            '<script>{"test": 5}</script>',
            options
        );
    });

    it('should skip <script> tags with JSON-like mime type suffixes', () => {
        return init(
            '<script type="application/jsonp">{"test": 9}</script>',
            '<script type="application/jsonp">{"test": 9}</script>',
            options
        );
    });

    it('should skip <script> tags with invalid JSON', () => {
        return init(
            '<script type="application/json">{test: 5}</script>',
            '<script type="application/json">{test: 5}</script>',
            options
        );
    });

    it('should preserve numbers without rounding, overflow or loss of negative zero', () => {
        return init(
            '<script type="application/json"> [ 9007199254740993, 1.234567890123456789, 1e400, -1e400, 1e-400, -0 ] </script>'
            + '<script type="application/json"> -0 </script>',
            '<script type="application/json">[9007199254740993,1.234567890123456789,1e400,-1e400,1e-400,-0]</script>'
            + '<script type="application/json">-0</script>',
            options
        );
    });

    it('should preserve duplicate keys and member order, including prototype-like keys', () => {
        return init(
            '<script type="application/json"> { "2": 2, "1": 1, "a": 3, "a": 4, "__proto__": { "x": 5 }, "constructor": 6 } </script>',
            '<script type="application/json">{"2":2,"1":1,"a":3,"a":4,"__proto__":{"x":5},"constructor":6}</script>',
            options
        );
    });

    it('should preserve whitespace and escapes inside strings while shortening unnecessary escapes', () => {
        return init(
            String.raw`<script type="application/json"> { "text" : " space \t\n\r \"quoted\" \\ path , : { } ", "unicode": "\u0061\/\uD800" } </script>`,
            String.raw`<script type="application/json">{"text":" space \t\n\r \"quoted\" \\ path , : { } ","unicode":"a/\ud800"}</script>`,
            options
        );
    });

    it('should minify JSON scalars and arrays', () => {
        return init(
            '<script type="application/json"> true </script>'
            + '<script type="application/json"> null </script>'
            + '<script type="application/json"> "hello world" </script>'
            + '<script type="application/json"> [ false, null, {}, [] ] </script>',
            '<script type="application/json">true</script>'
            + '<script type="application/json">null</script>'
            + '<script type="application/json">"hello world"</script>'
            + '<script type="application/json">[false,null,{},[]]</script>',
            options
        );
    });

    it('should leave malformed JSON and empty data blocks unchanged', async () => {
        for (const content of ['', ' \n\t ', '[1,]', 'true false', '"unterminated', String.raw`"\x3c"`]) {
            const html = `<script type="application/json">${content}</script>`;
            await init(html, html, options);
        }
    });

    it('should keep `<` escaped so JSON payloads cannot terminate the <script> element', () => {
        return init(
            '<script type="application/json">{"c":"\\u003Cscript>alert(1)\\u003C\\u002Fscript>\\u003Cp>injected\\u003C\\u002Fp>"}</script>',
            '<script type="application/json">{"c":"\\u003Cscript>alert(1)\\u003C/script>\\u003Cp>injected\\u003C/p>"}</script>',
            options
        );
    });

    it('should keep hostile JSON strings inside the script without swallowing subsequent elements', async () => {
        const content = String.raw`{ "\u003C!--\u003Cscript>" : "\u003C/ScRiPt>\u003Cimg src=x onerror=alert(1)>" }`;
        const result = await minify(`<script type="application/json">${content}</script><p>after</p>`, { ...options, preset: {} });
        const fragment = parseFragment(result);
        expect(fragment.childNodes.map(node => node.nodeName)).toEqual(['script', 'p']);

        const script = fragment.childNodes[0];
        if (!('childNodes' in script)) {
            throw new Error('Expected a script element');
        }
        const json = script.childNodes.map(node => 'value' in node ? node.value : '').join('');
        expect(JSON.parse(json)).toEqual(JSON.parse(content));
        expect(json).not.toContain('<');
    });
});

describe('minifyJson attributes', () => {
    const options: HtmlnanoOptions = { minifyJson: { attributes: ['data-json'] } };
    const autoOptions: HtmlnanoOptions = { minifyJson: { autoDetect: true } };

    it('keeps noscript end tags escaped when rewriting attributes', async () => {
        const html = `<noscript><div data-json='[ "&lt;/NoScript>", "&lt;/noscript >" ]'></div></noscript>`;
        const result = await minify(html, { ...options, preset: {}, skipConfigLoading: true });
        expect(result).toBe(`<noscript><div data-json='["&lt;/NoScript>","&lt;/noscript >"]'></div></noscript>`);
    });

    function readAttributes(html: string): Record<string, string> {
        const element = parseFragment(html).childNodes[0];
        if (!element || !('attrs' in element)) throw new Error('Expected an element');
        return Object.fromEntries(element.attrs.map(attr => [attr.name, attr.value]));
    }

    it('should detect JSON data attributes without requiring json in their names', async () => {
        const html = `<div DATA-CURRENT-STYLES=' { "message": "a  b", "large": 9007199254740993, "zero": -0, "exp": 1E+400, "x": 1, "x": 2 } ' data-current-context=' [ 1, { "x": 2 } ] '></div>`;
        const result = await minify(html, { ...autoOptions, preset: {} });
        expect(readAttributes(result)).toEqual({
            'data-current-styles': '{"message":"a  b","large":9007199254740993,"zero":-0,"exp":1E+400,"x":1,"x":2}',
            'data-current-context': '[1,{"x":2}]'
        });
        expect(await minify(result, { ...autoOptions, preset: {} })).toBe(result);
    });

    it('should leave non-data attributes unchanged during detection', async () => {
        const html = `<input title='{ "x": 1 }' value='[ 1, 2 ]' aria-label='{ "x": 2 }'>`;
        const result = await minify(html, { ...autoOptions, preset: {} });
        expect(readAttributes(result)).toEqual(readAttributes(html));
    });

    it('should skip ordinary data, invalid JSON, scalars and compact JSON during detection', async () => {
        for (const value of ['a  b', ' true ', ' -0 ', ' "{}" ', '[1,]', '{bad: 1}', '{ } trailing', '[ 1 }', '', ' \n ', '{"text":"a  b"}']) {
            const html = `<div data-state='${value}'></div>`;
            const result = await minify(html, { ...autoOptions, preset: {} });
            expect(readAttributes(result)['data-state']).toBe(value);
        }
    });

    it('should detect JSON escapes that can shrink even without removable whitespace', async () => {
        const html = String.raw`<div data-state='{"text":"\u0061"}'></div>`;
        const result = await minify(html, { ...autoOptions, preset: {} });
        expect(readAttributes(result)['data-state']).toBe('{"text":"a"}');
    });

    it('should keep detected values when HTML escaping would erase the savings', async () => {
        const html = `<div data-state='{ "text": "&&&&" }'></div>`;
        expect(await minify(html, { ...autoOptions, preset: {} })).toBe(html);
    });

    it('compares UTF-8 bytes after escaping and the reference pass', async () => {
        const html = String.raw`<div data-state='[ "\u20ac&"]'></div>`;
        // Removing the space and shortening the escape saves four bytes.
        // Encoding the ampersand costs those same four bytes.
        expect(await minify(html, { ...autoOptions, preset: {} })).toBe(html);
        const result = await minify(html, { preset: {}, ...autoOptions, minifyCharacterReferences: true });
        expect(result).toBe(`<div data-state='["€&"]'></div>`);
        expect(Buffer.byteLength(html) - Buffer.byteLength(result)).toBe(4);
    });

    it('should account for forced double quotes when measuring savings', async () => {
        const quoted = `<div data-state='{ "text": "value" }'></div>`;
        const result = await minify(quoted, { ...autoOptions, preset: {}, processOptions: { replaceQuote: false, quoteStyle: 2 } });
        expect(readAttributes(result)['data-state']).toBe('{"text":"value"}');
    });

    it('should decode detected JSON and preserve its strings across repeated runs', async () => {
        const html = `<div data-state='&#32;&#91;          &quot;a  b&quot;,          &quot;&amp;copy; &#39;&quot;          &#93;'></div>`;
        for (const decodeEntities of [false, true]) {
            const result = await minify(html, { ...autoOptions, preset: {}, processOptions: { decodeEntities } });
            expect(JSON.parse(readAttributes(result)['data-state'])).toEqual(['a  b', '&copy; \'']);
            expect(readAttributes(result)['data-state']).not.toContain('          ');
            expect(await minify(result, { ...autoOptions, preset: {}, processOptions: { decodeEntities } })).toBe(result);
        }
    });

    it('should allow explicit attribute rules alongside enabled or disabled detection', async () => {
        const html = `<div title=' true ' data-count=' -0 ' data-state='[ 1 ]'></div>`;
        for (const autoDetect of [false, true]) {
            const enabled: HtmlnanoOptions = {
                minifyJson: { autoDetect, attributes: ['title', 'data-count'] }
            };
            const result = await minify(html, { ...enabled, preset: {} });
            expect(readAttributes(result)).toEqual({
                title: 'true', 'data-count': '-0', 'data-state': autoDetect ? '[1]' : '[ 1 ]'
            });
        }
        const explicit = await minify(`<div title='{ "x": 1 }'></div>`, {
            preset: {},
            minifyJson: { autoDetect: true, attributes: ['title'] }
        });
        expect(readAttributes(explicit).title).toBe('{"x":1}');
    });

    it('should treat attribute names literally, including pattern characters', async () => {
        for (const [matching, unmatched] of [
            ['data-*', 'data-json'],
            ['data-json.*', 'data-json.value'],
            ['data-json[1]', 'data-json1'],
            ['data-json?', 'data-json']
        ]) {
            const html = `<div ${matching}='{ "x": 1 }' ${unmatched}='{ "x": 2 }'></div>`;
            const result = await minify(html, { preset: {}, minifyJson: { attributes: [matching] } });
            expect(readAttributes(result)).toEqual({
                [matching.toLowerCase()]: '{"x":1}',
                [unmatched.toLowerCase()]: '{ "x": 2 }'
            });
        }
    });

    it('should decode explicitly selected arrays and safely escape string contents', async () => {
        const selectedOptions = { minifyJson: { attributes: ['data-user-json'] } };
        const html = `<div data-user-json='&#32;&#91; &quot;a  b&quot;, &quot;&amp;copy; &#39;&quot; &#93;'></div>`;
        for (const decodeEntities of [false, true]) {
            const result = await minify(html, { ...selectedOptions, preset: {}, processOptions: { decodeEntities } });
            expect(JSON.parse(readAttributes(result)['data-user-json'])).toEqual(['a  b', '&copy; \'']);
            expect(await minify(result, { ...selectedOptions, preset: {}, processOptions: { decodeEntities } })).toBe(result);
        }
    });

    it('should preserve string spaces, number spelling, duplicate keys and unselected data', async () => {
        const html = `<div data-json='{ "message": "a  b", "large": 9007199254740993, "fraction": 1.234567890123456789, "zero": -0, "exp": 1E+400, "exp": 1e-400 }' data-other='{ "x": 1 }' data-message="a  b">X</div>`;
        const result = await minify(html, { ...options, preset: {} });
        expect(readAttributes(result)).toEqual({
            'data-json': '{"message":"a  b","large":9007199254740993,"fraction":1.234567890123456789,"zero":-0,"exp":1E+400,"exp":1e-400}',
            'data-other': '{ "x": 1 }',
            'data-message': 'a  b'
        });
        expect(await minify(result, { ...options, preset: {} })).toBe(result);
    });

    it('should require explicit selection, including with the safe preset', async () => {
        const html = `<div data-json='{ "x": 1 }'></div>`;
        for (const minifyJson of [true, false, {}, { attributes: [] }, { autoDetect: false }]) {
            const result = await minify(html, { preset: {}, minifyJson });
            expect(readAttributes(result)['data-json']).toBe('{ "x": 1 }');
        }
        const result = await minify(html);
        expect(readAttributes(result)['data-json']).toBe('{ "x": 1 }');
    });

    it('should match exact names on every element without case distinctions', async () => {
        const html = `<DIV DATA-JSON='[ 1, 2 ]' data-state='[ 3 ]'></DIV><span data-json='[ 4 ]'></span>`;
        await init(html, '<DIV DATA-JSON="[1,2]" data-state="[ 3 ]"></DIV><span data-json="[4]"></span>', {
            minifyJson: { attributes: ['DATA-JSON'] }
        });
    });

    it('should leave invalid JSON, empty values and boolean attributes unchanged', async () => {
        for (const value of ['{bad: 1}', '[1,]', '{&quot;x&quot;: }', '', ' \n ', 'true false']) {
            const html = `<div data-json='${value}'></div>`;
            const result = await minify(html, { ...options, preset: {} });
            expect(readAttributes(result)['data-json']).toBe(readAttributes(html)['data-json']);
        }
        await init('<div data-json></div>', '<div data-json></div>', options);
    });

    it('should still minify JSON scripts when attribute rules are supplied', () => {
        return init(`<script type="application/json"> { "x": 1 } </script><div data-json='[ 2 ]'></div>`,
            '<script type="application/json">{"x":1}</script><div data-json="[2]"></div>', options);
    });

    it('should skip attribute minification in XML mode', async () => {
        const html = `<div data-json='[ 1, 2 ]'></div>`;
        for (const enabled of [options, autoOptions]) {
            const result = await minify(html, { ...enabled, preset: {}, processOptions: { xmlMode: true } });
            expect(readAttributes(result)['data-json']).toBe('[ 1, 2 ]');
        }
    });

    const payloads = [
        String.raw` { "text": "a  b \t\n\r \"quoted\" \\ path", "entity": "&amp;copy; &amp;#39; &copy; &notit;", "syntax": "&apos; &lt;/div&gt;&lt;img src=x&gt;", "escape": "\u0026quot; \u0027 \u0061\/\uD800" } `,
        String.raw` [ "\&quot;", "&#39;", "&amp;copy;" ] `,
        String.raw` "\&quot; &#39; &amp;copy;" `,
        ' true ', ' null ', ' -0 ', ' 1E+400 ', ' {} '
    ];
    for (const decodeEntities of [false, true]) {
        for (const quoteStyle of [undefined, 0, 1, 2] as const) {
            for (const replaceQuote of [false, true]) {
                it(`should preserve entities and quotes with decodeEntities=${decodeEntities}, quoteStyle=${quoteStyle}, replaceQuote=${replaceQuote}`, async () => {
                    for (const payload of payloads) {
                        const html = `<div data-json='${payload}'></div><p>after</p>`;
                        const original: unknown = JSON.parse(readAttributes(html)['data-json']);
                        const renderOptions = { decodeEntities, quoteStyle, replaceQuote };
                        const result = await minify(html, { ...options, preset: {}, processOptions: { ...renderOptions } });
                        expect(JSON.parse(readAttributes(result)['data-json'])).toEqual(original);
                        expect(parseFragment(result).childNodes.map(node => node.nodeName)).toEqual(['div', 'p']);
                        expect(await minify(result, { ...options, preset: {}, processOptions: { ...renderOptions } })).toBe(result);
                    }
                });
            }
        }
    }

    it('should compose with character reference minification and quote removal', async () => {
        const html = `<div data-json='{ &quot;text&quot;: &quot;&amp;copy; &#39; a  b&quot; }'></div>`;
        for (const decodeEntities of [false, true]) {
            const enabled = { ...options, minifyCharacterReferences: { decodeAll: true }, removeAttributeQuotes: true };
            const result = await minify(html, { ...enabled, preset: {}, processOptions: { decodeEntities } });
            expect(JSON.parse(readAttributes(result)['data-json'])).toEqual({ text: '&copy; \' a  b' });
            expect(await minify(result, { ...enabled, preset: {}, processOptions: { decodeEntities } })).toBe(result);
        }
    });

    it('should preserve double-encoded quotes with the default parser', async () => {
        const html = `<div data-json='{ "text": "&amp;quot; &amp;#34;" }'></div>`;
        const result = await minify(html, { ...options, preset: {} });
        expect(JSON.parse(readAttributes(result)['data-json'])).toEqual({ text: '&quot; &#34;' });
        expect(await minify(result, { ...options, preset: {} })).toBe(result);
    });

    it('should preserve selected JSON in native templates with entity decoding', async () => {
        const html = `<template><div data-json='{ "text": "&amp;copy; &#39;" }'></div></template>`;
        for (const decodeEntities of [false, true]) {
            const enabled = { ...options, minifyHtmlTemplate: true };
            const result = await minify(html, { ...enabled, preset: {}, processOptions: { decodeEntities } });
            const template = parseFragment(result).childNodes[0];
            if (!('content' in template) || !('childNodes' in template.content)) throw new Error('Expected a template');
            const child = template.content.childNodes[0];
            if (!('attrs' in child)) throw new Error('Expected an element');
            expect(JSON.parse(child.attrs[0].value)).toEqual({ text: '&copy; \'' });
            expect(await minify(result, { ...enabled, preset: {}, processOptions: { decodeEntities } })).toBe(result);
        }
    });
});
