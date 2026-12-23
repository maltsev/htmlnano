import { expect } from 'expect';
import type { Expect } from 'expect';
import {
    extractCssFromStyleNode,
    extractTextContentFromNode,
    getTagName,
    isAmpBoilerplate,
    isComment,
    isConditionalComment,
    isCssStyleType,
    isEventHandler,
    isStyleNode,
    normalizeMimeType,
    optionalImport,
    stripCssCdata,
    wrapCssCdata
} from '../src/helpers.ts';

describe('[helpers]', () => {
    context('getTagName()', () => {
        it('should normalize element names without changing the node', () => {
            const node = { type: 'element' as const, tag: 'ScRiPt', attrs: {}, children: [] };
            expect(getTagName(node)).toBe('script');
            expect(node.tag).toBe('ScRiPt');
            expect(getTagName({ type: 'element', tag: 'my-Widget', attrs: {}, children: [] })).toBe('my-widget');
        });

        it('should return an empty string for text or missing nodes', () => {
            expect(getTagName({ type: 'text', value: 'text' })).toBe('');
            expect(getTagName(null)).toBe('');
            expect(getTagName(undefined)).toBe('');
        });
    });

    context('isEventHandler()', () => {
        it('should recognize global handlers independently of attribute and tag casing', () => {
            expect(isEventHandler('OnClick', 'MY-WIDGET')).toBe(true);
            expect(isEventHandler('onanimationend', 'div')).toBe(true);
            expect(isEventHandler('ontouchstart', 'div')).toBe(true);
        });

        it('should preserve unknown on-prefixed attributes', () => {
            expect(isEventHandler('onstate', 'my-widget')).toBe(false);
            expect(isEventHandler('onion')).toBe(false);
            expect(isEventHandler('')).toBe(false);
        });

        it('should scope window handlers when an element name is provided', () => {
            expect(isEventHandler('onmessage')).toBe(true);
            expect(isEventHandler('onmessage', 'BODY')).toBe(true);
            expect(isEventHandler('onmessage', 'frameset')).toBe(true);
            expect(isEventHandler('onmessage', 'div')).toBe(false);
        });
    });

    context('isAmpBoilerplate()', () => {
        it('should detect AMP boilerplate', () => {
            expect(isAmpBoilerplate({
                type: 'element',
                tag: 'style', children: [],
                attrs: { 'amp-boilerplate': '' }
            })).toBe(true);
            expect(isAmpBoilerplate({ type: 'element', tag: 'style', attrs: {}, children: [] })).toBe(false);
        });
    });

    context('isComment()', () => {
        it('should detect HTML comments', () => {
            expect(isComment({ type: 'comment', value: ' comment ' })).toBe(true);
            expect(isComment({ type: 'comment', value: ' [if IE 6]><p>You are using IE 6<![endif]' })).toBe(true);
            expect(isComment({ type: 'text', value: 'Some text' })).toBe(false);
        });
    });

    context('isConditionalComment()', () => {
        it('should detect conditional HTML comments', () => {
            expect(isConditionalComment(' [if IE 6]><p>You are using IE 6<![endif]')).toBe(true);
            expect(isConditionalComment(' comment ')).toBe(false);
            expect(isConditionalComment('Some text')).toBe(false);
        });
    });

    context('isStyleNode()', () => {
        it('should detect <style> nodes', () => {
            expect(isStyleNode({ type: 'element', tag: 'style', attrs: {}, children: [{ type: 'text', value: 'abc' }] })).toBe(true);
            expect(isStyleNode({ type: 'element', tag: 'style', attrs: {}, children: [{ type: 'text', value: 'a' }, { type: 'text', value: 'b' }] })).toBe(true);
            expect(isStyleNode({ type: 'element', tag: 'style', attrs: {}, children: [] })).toBe(false);
            expect(isStyleNode({ type: 'element', tag: 'div', attrs: {}, children: [] })).toBe(false);
            expect(isStyleNode({
                type: 'element',
                tag: 'style',
                children: [{ type: 'text', value: 'abc' }],
                attrs: { 'amp-boilerplate': '' }
            })).toBe(false);
        });
    });

    context('extractCssFromStyleNode()', () => {
        it('separates even empty CSS text nodes and skips non-text children', () => {
            expect(extractCssFromStyleNode({
                type: 'element', tag: 'style', attrs: {},
                children: [
                    { type: 'text', value: '' },
                    { type: 'comment', value: 'ignored' },
                    { type: 'text', value: 'p{}' },
                    { type: 'text', value: '' }
                ]
            })).toBe(' p{} ');
        });

        it('should extract CSS from <style> node', () => {
            expect(extractCssFromStyleNode({
                type: 'element',
                tag: 'style', attrs: {},
                children: [{ type: 'text', value: 'abc' }]
            })).toBe('abc');
            expect(extractCssFromStyleNode({
                type: 'element',
                tag: 'style', attrs: {},
                children: [
                    { type: 'text', value: 'abc' },
                    { type: 'text', value: 'def' }
                ]
            })).toBe('abc def');
        });
    });

    context('optionalImport()', () => {
        it('should return the dependency when resolved', async () => {
            const imported = await optionalImport('expect') as Expect | { expect: Expect };
            // In Node 20, expect module has both default and named exports
            // In Node 21+, the structure might be different
            // Check if we got the module object with expect property or the expect function directly
            // TODO: Maybe there is a better way to handle that?
            if (typeof imported === 'function' && imported.name === 'expect') {
                expect(imported).toBe(expect);
            } else {
                expect((imported as { expect: Expect }).expect).toBe(expect);
            }
        });

        it('should return null when module not found', async () => {
            expect(await optionalImport('null')).toBe(null);
        });

        it('warns about a missing dependency only when requested', async () => {
            const warnings: string[] = [];
            const warn = console.warn;
            console.warn = (message: string) => warnings.push(message);
            try {
                expect(await optionalImport('missing-htmlnano-dependency', 'example')).toBeNull();
                expect(await optionalImport('missing-htmlnano-dependency', 'example', true)).toBeNull();
                expect(warnings).toEqual([`You have to install "missing-htmlnano-dependency" in order to use htmlnano's "example" module`]);
            } finally {
                console.warn = warn;
            }
        });

        it('surfaces missing transitive dependencies even with warnings disabled', async () => {
            const moduleUrl = `${process.cwd()}/test/fixtures/optionalImportNested.cjs`;
            await expect(optionalImport(moduleUrl, 'example', true)).rejects.toThrow('missing-htmlnano-transitive-dependency');
        });

        it('should rethrow non-module-not-found errors', async () => {
            const moduleUrl = `${process.cwd()}/test/fixtures/optionalImportThrows.cjs`;

            await expect(optionalImport(moduleUrl)).rejects.toThrow('optional import boom');
        });
    });

    context('extractTextContentFromNode()', () => {
        it('should extract only text children from node content arrays', () => {
            expect(extractTextContentFromNode({
                type: 'element',
                tag: 'div', attrs: {},
                children: [{ type: 'text', value: 'hello' }, { type: 'element', tag: 'span', attrs: {}, children: [{ type: 'text', value: 'ignored' }] }, { type: 'text', value: ' world' }]
            })).toBe('hello world');
        });

        it('should return empty string for empty children', () => {
            expect(extractTextContentFromNode({ type: 'element', tag: 'div', attrs: {}, children: [] })).toBe('');
        });
    });

    context('stripCssCdata()', () => {
        it('should unwrap CDATA when present', () => {
            expect(stripCssCdata('<![CDATA[.a { color: red; }]]>')).toEqual({
                strippedCss: '.a { color: red; }',
                isCdataWrapped: true
            });
        });

        it('should keep input when no CDATA is present', () => {
            expect(stripCssCdata('.a { color: red; }')).toEqual({
                strippedCss: '.a { color: red; }',
                isCdataWrapped: false
            });
        });
    });

    context('wrapCssCdata()', () => {
        it('should wrap CSS when requested', () => {
            expect(wrapCssCdata('body{}', true)).toBe('<![CDATA[body{}]]>');
        });

        it('should keep CSS when no wrapping is requested', () => {
            expect(wrapCssCdata('body{}', false)).toBe('body{}');
        });
    });

    context('isCssStyleType()', () => {
        it('should treat missing type as CSS', () => {
            expect(isCssStyleType({ type: 'element', tag: 'style', attrs: {}, children: [] })).toBe(true);
        });

        it('should treat empty type as CSS', () => {
            expect(isCssStyleType({ type: 'element', tag: 'style', children: [], attrs: { type: '' } })).toBe(true);
        });

        it('should reject non-string types', () => {
            expect(isCssStyleType({ type: 'element', tag: 'style', children: [], attrs: { type: true } })).toBe(false);
        });

        it('should detect text/css types with parameters', () => {
            expect(isCssStyleType({ type: 'element', tag: 'style', children: [], attrs: { type: 'text/css; charset=utf-8' } })).toBe(true);
        });

        it('should reject non-CSS types', () => {
            expect(isCssStyleType({ type: 'element', tag: 'style', children: [], attrs: { type: 'text/plain' } })).toBe(false);
        });
    });

    context('normalizeMimeType()', () => {
        it('should normalize and lowercase mime types', () => {
            expect(normalizeMimeType(' Text/HTML; charset=utf-8 ')).toBe('text/html');
        });

        it('should return empty string for blank values', () => {
            expect(normalizeMimeType('   ')).toBe('');
        });
    });
});
