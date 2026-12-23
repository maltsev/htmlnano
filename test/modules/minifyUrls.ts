import { expect } from 'expect';
import { runInNewContext } from 'node:vm';
import type { HtmlElement } from '../../src/types.js';
import { decodeHTMLAttribute } from 'entities';
import { parseSrcset } from 'srcset';
import * as htmlnano from '../../dist/index.mjs';
import { init } from '../htmlnano.ts';
import safePreset from '../../dist/presets/safe.mjs';
import maxPreset from '../../dist/presets/max.mjs';
import ampSafePreset from '../../dist/presets/ampSafe.mjs';

describe('minifyUrls', () => {
    it('shouldn\'t be enabled with safe preset', () => {
        const html = '<a href="https://example.com/foo/bar/baz">bar</a>';
        expect(safePreset.minifyUrls).toBeUndefined();
        return init(html, html, {
            minifyUrls: false
        });
    });

    it('shouldn\'t be enabled with max preset', () => {
        const html = '<a href="https://example.com/foo/bar/baz">bar</a>';
        expect(maxPreset.minifyUrls).toBeUndefined();
        return init(html, html, { minifyUrls: false });
    });

    it('shouldn\'t be enabled with ampSafe preset', () => {
        const html = '<a href="https://example.com/foo/bar/baz">bar</a>';
        expect(ampSafePreset.minifyUrls).toBeUndefined();
        return init(html, html, { minifyUrls: false });
    });

    it('shouldn\'t be enabled with invalid configuration', () => {
        const html = '<a href="https://example.com/foo/bar/baz">bar</a>';
        return Promise.all([
            // @ts-expect-error invalid configuration is ignored at runtime
            init(html, html, { minifyUrls: 1000 }),
            // "true" is not allowed since relateurl requires a URL instance for base
            // @ts-expect-error invalid configuration is ignored at runtime
            init(html, html, { minifyUrls: true })
        ]);
    });

    it('should work with URL', () => {
        const html = '<a href="https://example.com/foo/bar/baz">bar</a>';
        const expected = '<a href="foo/bar/baz">bar</a>';

        return init(
            html,
            expected,
            { minifyUrls: new URL('https://example.com') }
        );
    });

    it('should work with string', () => {
        const html = '<a href="https://example.com/foo/bar/baz">bar</a>';
        const expected = '<a href="foo/bar/baz">bar</a>';

        return init(
            html,
            expected,
            { minifyUrls: 'https://example.com' }
        );
    });

    it('should work with sub-directory', () => {
        return Promise.all([
            init(
                '<a href="https://example.com/foo/bar/baz">bar</a>',
                '<a href="bar/baz">bar</a>',
                { minifyUrls: 'https://example.com/foo/' }
            ),
            init(
                '<a href="https://example.com/foo/bar">bar</a>',
                '<a href="../bar">bar</a>',
                { minifyUrls: 'https://example.com/foo/baz/' }
            ),
            init(
                '<a href="https://example.com/foo/bar/baz">bar</a>',
                '<a href="/foo/bar/baz">bar</a>',
                { minifyUrls: 'https://example.com/baz/' }
            ),
            init(
                '<a href="https://example.com/foo/bar/index.html">bar</a>',
                '<a href="/foo/bar/index.html">bar</a>',
                { minifyUrls: 'https://example.com/bar/baz/' }
            )
        ]);
    });

    it('should produce protocol-relative urls for same-scheme cross-host links', () => {
        return init(
            '<a href="https://other.com/foo">bar</a>',
            '<a href="//other.com/foo">bar</a>',
            { minifyUrls: 'https://example.com/' }
        );
    });

    it('shouldn\'t process link[rel=canonical] tag', () => {
        const html = '<link href="https://example.com/baz/" rel="canonical">';

        return init(html, html, { minifyUrls: 'https://example.com/' });
    });

    it('should process srcset', () => {
        return init(
            '<img srcset="https://example.com/foo/bar/image.png 1x, https://example.com/foo/bar/image2.png.png 2x">',
            '<img srcset="../bar/image.png 1x, ../bar/image2.png.png 2x">',
            { minifyUrls: 'https://example.com/foo/baz/' }
        );
    });

    it('shouldn\'t process "invalid" srcset', () => {
        const html = '<img srcset="https://example.com/foo/bar/image.png 1y ,https://example.com/foo/bar/image2.png.png 2y">';

        return init(
            html,
            html,
            { minifyUrls: 'https://example.com/foo/baz/' }
        );
    });

    it('should minify javascript url', () => {
        return init(
            '<img src="javascript:alert(true)">',
            '<img src="javascript:alert(!0);">',
            { minifyUrls: 'https://example.com/foo/baz/' }
        );
    });

    it('should minify javascript url with mixed case protocol', () => {
        return init(
            '<img src="JaVaScRiPt:alert(true)">',
            '<img src="javascript:alert(!0);">',
            { minifyUrls: 'https://example.com/foo/baz/' }
        );
    });

    it('should minify javascript url with leading whitespace', () => {
        return init(
            '<img src="  JaVaScRiPt:alert(true)">',
            '<img src="  javascript:alert(!0);">',
            { minifyUrls: 'https://example.com/foo/baz/' }
        );
    });

    it('should skip non-http schemes', () => {
        const html = '<a href="mailto:user@example.com">mail</a><a href="tel:+123">tel</a><a href="data:text/plain,hi">data</a>';
        return init(html, html, { minifyUrls: 'https://example.com/' });
    });

    it('should skip hash and query only urls', () => {
        const html = '<a href="#section">hash</a><a href="?foo=bar">query</a>';
        return init(html, html, { minifyUrls: 'https://example.com/' });
    });

    it('should process link imagesrcset', () => {
        return init(
            '<link rel="preload" imagesrcset="https://example.com/foo/bar.png 1x, https://example.com/foo/baz.png 2x">',
            '<link rel="preload" imagesrcset="bar.png 1x, baz.png 2x">',
            { minifyUrls: 'https://example.com/foo/' }
        );
    });

    it('should shorten equivalent resource URLs with the maximum preset', async () => {
        const base = 'https://hell.meiert.org/core/html/minifier-test.html';
        const html = '<img src="https://user:pass@cdn.example:8443/image.png?size=1,2&mode=&format=png"'
            + ' srcset="https://hell.meiert.org/core/html/local.png 1x, https://cdn.example/image.png?size=2,4 2x, data:image/png;base64,AAAA 3x">'
            + '<link rel="preload" as="image" imagesrcset="https://cdn.example/small.png?size=4,8 400w, https://cdn.example/large.png?size=8,16 800w">';
        const { html: minified } = await htmlnano.process(html, { minifyUrls: base }, maxPreset);
        expect(minified).toContain('src="//user:pass@cdn.example:8443/image.png?size=1,2&mode=&format=png"');
        expect(minified).toContain('srcset="local.png 1x,//cdn.example/image.png?size=2,4 2x,data:image/png;base64,AAAA 3x"');
        expect(minified).toContain('imagesrcset="//cdn.example/small.png?size=4,8 400w,//cdn.example/large.png?size=8,16 800w"');
        expect(Buffer.byteLength(minified)).toBeLessThan(Buffer.byteLength(html));

        function resolveResources(source: string) {
            const [img, link] = htmlnano.parser(source) as HtmlElement[];
            const resolveSet = (value: string) => parseSrcset(decodeHTMLAttribute(value), { strict: true })
                .map(item => ({ ...item, url: new URL(item.url, base).href }));
            return {
                src: new URL(decodeHTMLAttribute(img.attrs.src as string), base).href,
                srcset: resolveSet(img.attrs.srcset as string),
                imagesrcset: resolveSet(link.attrs.imagesrcset as string)
            };
        }

        expect(resolveResources(minified)).toEqual(resolveResources(html));
    });

    it('should keep resource schemes when the base uses a different scheme', () => {
        const html = '<img src="https://cdn.example/image.png?size=1,2" '
            + 'srcset="https://cdn.example/image.png?size=1,2 1x, data:image/png;base64,AAAA 2x">'
            + '<link rel="preload" imagesrcset="https://cdn.example/image.png?size=1,2 1x">';
        return Promise.all(['http://example.com/', 'file:///pages/index.html'].map(minifyUrls =>
            init(html, html, { minifyUrls })));
    });

    it('should account for quotes and the original attribute spelling', () => {
        return Promise.all([
            init(
                '<img src="https://cdn.example/image.png"><img src="https://cdn.example/image.png?size=1,2">',
                '<img src=//cdn.example/image.png><img src="//cdn.example/image.png?size=1,2">',
                { minifyUrls: 'https://example.com/', removeAttributeQuotes: true }
            ),
            init(
                '<img src="https://cdn.example/image.png?a=1&b=2&c=3">',
                '<img src="https://cdn.example/image.png?a=1&b=2&c=3">',
                { minifyUrls: 'https://example.com/' }
            )
        ]);
    });

    it('counts reference savings before comparing resource URL sizes', () => {
        return init(
            '<img src="https://cdn.example/é?a=1&b=2&c=3">',
            '<img src="//cdn.example/é?a=1&b=2&c=3">',
            { minifyUrls: 'https://example.com/', minifyCharacterReferences: true }
        );
    });

    it('should keep srcset URL tokens from becoming candidate separators', () => {
        return init(
            '<img srcset="https://example.com/foo/,image.png 1x, https://example.com/foo/other.png 2x">',
            '<img srcset="//example.com/foo/,image.png 1x, other.png 2x">',
            { minifyUrls: 'https://example.com/foo/' }
        );
    });

    it('should strip the default port for the matching scheme', () => {
        return Promise.all([
            init(
                '<a href="https://example.com:443/foo/bar">bar</a>',
                '<a href="bar">bar</a>',
                { minifyUrls: 'https://example.com/foo/' }
            ),
            init(
                '<a href="http://other.com:80/foo/bar">bar</a>',
                '<a href="http://other.com/foo/bar">bar</a>',
                { minifyUrls: 'https://example.com/foo/' }
            )
        ]);
    });

    it('shouldn\'t strip a non-default port', () => {
        return Promise.all([
            init(
                '<a href="https://other.com:8443/foo/bar">bar</a>',
                '<a href="//other.com:8443/foo/bar">bar</a>',
                { minifyUrls: 'https://example.com/foo/' }
            ),
            init(
                '<a href="http://other.com:443/foo/bar">bar</a>',
                '<a href="http://other.com:443/foo/bar">bar</a>',
                { minifyUrls: 'https://example.com/foo/' }
            )
        ]);
    });

    it('should preserve empty URL delimiters', () => {
        return Promise.all([
            init(
                '<a href="https://example.com/foo/bar?">bar</a>',
                '<a href="https://example.com/foo/bar?">bar</a>',
                { minifyUrls: 'https://example.com/foo/' }
            ),
            init(
                '<a href="https://example.com/foo/bar#">bar</a>',
                '<a href="bar#">bar</a>',
                { minifyUrls: 'https://example.com/foo/' }
            ),
            init(
                '<a href="https://example.com/foo/bar?#">bar</a>',
                '<a href="https://example.com/foo/bar?#">bar</a>',
                { minifyUrls: 'https://example.com/foo/' }
            )
        ]);
    });

    it('shouldn\'t remove a non-empty query or fragment', () => {
        return Promise.all([
            init(
                '<a href="https://example.com/foo/bar?x=1">bar</a>',
                '<a href="bar?x=1">bar</a>',
                { minifyUrls: 'https://example.com/foo/' }
            ),
            init(
                '<a href="https://example.com/foo/bar#top">bar</a>',
                '<a href="bar#top">bar</a>',
                { minifyUrls: 'https://example.com/foo/' }
            )
        ]);
    });

    it('should normalize srcset urls', () => {
        return init(
            '<img srcset="https://example.com:443/foo/bar.png 1x, https://example.com/foo/baz.png# 2x">',
            '<img srcset="bar.png 1x, baz.png# 2x">',
            { minifyUrls: 'https://example.com/foo/' }
        );
    });

    it('shouldn\'t normalize canonical link or javascript urls', () => {
        return Promise.all([
            init(
                '<link href="https://example.com:443/foo/bar#" rel="canonical">',
                '<link href="https://example.com:443/foo/bar#" rel="canonical">',
                { minifyUrls: 'https://example.com/foo/' }
            ),
            init(
                '<a href="javascript:alert(true)">js</a>',
                '<a href="javascript:alert(!0);">js</a>',
                { minifyUrls: 'https://example.com/foo/' }
            )
        ]);
    });

    it('should not turn a path into an executable URL scheme', () => {
        return init(
            '<a href="https://example.com/foo/javascript:alert(1)">link</a>',
            '<a href="./javascript:alert(1)">link</a>',
            { minifyUrls: 'https://example.com/foo/' }
        );
    });

    for (const suffix of ['bar?a=1&a=2', 'bar?a=', 'bar?a=%20', 'bar#section#', 'bar#section?', '/other.com/x']) {
        it(`should preserve the destination of ${suffix}`, () => {
            const value = `https://example.com/foo/${suffix}`;
            const html = `<a href="${value}">link</a>`;
            // Fragment delimiters must survive; unsafe legacy query/path rewrites are skipped.
            const expected = suffix.startsWith('bar#') ? `<a href="${suffix}">link</a>` : html;
            return init(html, expected, { minifyUrls: 'https://example.com/foo/' });
        });
    }

    it('should handle character references before shortening a URL', () => {
        return init(
            '<a href="https://example.com/foo/&#106;avascript:alert(1)">link</a>',
            '<a href="./javascript:alert(1)">link</a>',
            { minifyUrls: 'https://example.com/foo/' }
        );
    });

    it('should recognize canonical tokens regardless of case or character references', () => {
        const html = '<LINK HREF="https://example.com/foo/" REL="alternate &#67;ANONICAL">';
        return init(html, html, { minifyUrls: 'https://example.com/' });
    });

    it('should preserve URLs when a document supplies its own base', () => {
        const html = '<a href="https://example.com/foo/a">link</a><base href="http://other.com/">'
            + '<img src="https://cdn.example/b?size=1,2" srcset="https://cdn.example/b?size=2,4 2x">';
        return init(html, html, { minifyUrls: 'https://example.com/foo/' });
    });

    it('should process source URLs and mixed case tags', () => {
        return init(
            '<SOURCE SRC="https://example.com/foo/video.mp4"><source srcset="https://example.com/foo/image.png 1x">',
            '<SOURCE SRC="video.mp4"><source srcset="image.png 1x">',
            { minifyUrls: 'https://example.com/foo/' }
        );
    });

    it('should preserve JavaScript URL scope and completion values', async () => {
        for (const source of [
            'var longName = 1; longName',
            '"replacement document"',
            'void "replacement document"',
            'if (true) "replacement document";',
            'function a() { return "value"; } a()',
            '"hello" // trailing comment',
            'var value = "%22"; value',
            '"&quot;"',
            '"&" + "quot;"'
        ]) {
            const html = `<a href="javascript:${encodeURIComponent(source)}">link</a>`;
            const result = await htmlnano.process(html, { minifyUrls: 'https://example.com/' }, {});
            const node = htmlnano.parser(result.html)[0] as HtmlElement;
            const attr = node.attrs.href as string;
            const code = decodeURIComponent(decodeHTMLAttribute(attr).slice('javascript:'.length));
            const originalContext: Record<string, unknown> = {};
            const minifiedContext: Record<string, unknown> = {};
            expect(runInNewContext(code, minifiedContext)).toEqual(runInNewContext(source, originalContext));
            expect(minifiedContext.longName).toEqual(originalContext.longName);
            expect(minifiedContext.value).toEqual(originalContext.value);
            expect(typeof minifiedContext.a).toEqual(typeof originalContext.a);
        }
    });

    it('should decode HTML character references in JavaScript URLs', () => {
        const html = '<a href="javascript:alert(&quot;hello&quot;)">link</a>';
        const expected = `<a href='javascript:alert("hello");'>link</a>`;
        const options = { minifyUrls: 'https://example.com/' };
        return Promise.all([
            init(html, expected, options),
            init(html, expected, options, { decodeEntities: true })
        ]);
    });

    it('should preserve invalid or ambiguous JavaScript URL inputs', () => {
        return Promise.all([
            'javascript:return alert(true)',
            'javascript:alert(',
            'javascript:alert("%ZZ")',
            'javascript:alert("a\nb")',
            'java\nscript:alert(true)',
            '\u00a0javascript:alert(true)'
        ].map((value) => {
            const html = `<a href='${value}'>link</a>`;
            const expected = value.includes('"') ? html : `<a href="${value}">link</a>`;
            return init(html, expected, { minifyUrls: 'https://example.com/' });
        }));
    });

    for (const value of ['x', 'a 1x, b 2x', 'x 1y', 'good.png 2x, x 1y', 'a.png\u00a0b.png 2x', 'image.png,other.png 2x']) {
        it(`should preserve srcset candidates in ${value}`, () => {
            const html = `<img srcset="${value}">`;
            return init(html, html, { minifyUrls: 'https://example.com/' });
        });
    }

    it('should handle character references in srcset URLs', () => {
        return init(
            '<img srcset="https://example.com/foo/&#106;avascript:image.png 1x, https://example.com/foo/other.png?a=1&amp;b=2 2x">',
            '<img srcset="./javascript:image.png 1x, other.png?a=1&amp;b=2 2x">',
            { minifyUrls: 'https://example.com/foo/' }
        );
    });

    it('should not introduce empty resource URLs', () => {
        return Promise.all([
            init(
                '<img src="https://example.com/foo/" srcset="https://example.com/foo/ 1x">',
                '<img src="./" srcset="./ 1x">',
                { minifyUrls: 'https://example.com/foo/' }
            ),
            init(
                '<iframe src="https://example.com/foo/page.html"></iframe>',
                '<iframe src="//example.com/foo/page.html"></iframe>',
                { minifyUrls: 'https://example.com/foo/page.html' }
            )
        ]);
    });

    it('should preserve identifier attributes that look like URLs', () => {
        const html = '<img usemap="https://example.com/foo/#map"><input usemap="https://example.com/foo/#map">'
            + '<object usemap="https://example.com/foo/#map"></object><img usemap=" #map ">'
            + '<script for="https://example.com/foo/window" event="onload">alert(true)</script>'
            + '<script for="javascript:alert(true)"></script>';
        return init(html, html, { minifyUrls: 'https://example.com/foo/' });
    });
});
