import { expect } from 'expect';
import { defaultTreeAdapter, html, parse, parseFragment } from 'parse5';
import * as htmlnano from '../../dist/index.mjs';
import { initIdempotent } from '../htmlnano.ts';

describe('self-closing foreign elements with minifySvg disabled', () => {
    const options = { removeOptionalTags: { removeStartTags: false }, minifySvg: false, skipConfigLoading: true };

    async function checkFragment(input: string, output: string, overrides = {}) {
        await initIdempotent(input, output, { ...options, ...overrides });
        expect(parseFragment(output)).toEqual(parseFragment(input));
    }

    it('closes empty SVG and MathML elements with quoted and unquoted final attributes', async () => {
        const input = '<svg><path d="M0 0"></path><use href="#dot"></use></svg><math><mspace width="1em"></mspace></math>';
        await checkFragment(input, '<svg><path d="M0 0" /><use href="#dot" /></svg><math><mspace width="1em" /></math>');
        await checkFragment(
            input,
            '<svg><path d="M0 0" /><use href=#dot /></svg><math><mspace width=1em /></math>',
            { removeAttributeQuotes: true }
        );
    });

    it('preserves text, whitespace, comments and child elements', async () => {
        const input = '<svg><text>α</text><text> </text><g><!--keep--></g><g><path></path></g></svg>'
            + '<math><mtext>∑</mtext><mrow><!--keep--></mrow><mrow></mrow></math>';
        await checkFragment(input, input.replace('<path></path>', '<path />').replace('<mrow></mrow>', '<mrow />'));
    });

    it('checks SVG and MathML integration points and nested foreign roots', async () => {
        const input = '<svg><foreignObject><my-box></my-box><svg><path></path></svg></foreignObject>'
            + '<desc><g></g></desc><title><g></g></title><path></path></svg>'
            + '<math><mtext><span></span><mglyph></mglyph><svg><path></path></svg></mtext>'
            + '<annotation-xml encoding="TEXT&#47;HTML"><my-box></my-box></annotation-xml>'
            + '<annotation-xml><svg><path></path></svg></annotation-xml><mspace></mspace></math>';
        await checkFragment(input, input.replace(/<path><\/path>/g, '<path />').replace('<mglyph></mglyph>', '<mglyph />').replace('<mspace></mspace>', '<mspace />'));
    });

    it('stops at breakout tags and checks foreign content inside templates', async () => {
        const input = '<svg><g><div></div><path></path></g></svg>'
            + '<math><mrow><font color="red"></font><mspace></mspace></mrow></math>'
            + '<template><svg><template></template><circle></circle></svg><math><mrow></mrow></math></template>';
        await checkFragment(
            input,
            input.replace('<template></template>', '<template />')
                .replace('<circle></circle>', '<circle />').replace('<mrow></mrow>', '<mrow />')
        );
    });

    it('leaves raw text and SVG or MathML fragment children with no explicit root alone', async () => {
        const input = '<path></path><mspace></mspace><noscript><svg><path></path></svg></noscript>'
            + '<svg></svg><math></math><div>tail</div>';
        await checkFragment(input, input.replace('<svg></svg>', '<svg />').replace('<math></math>', '<math />'));

        for (const [tag, name, namespace] of [['path', 'svg', html.NS.SVG], ['mspace', 'math', html.NS.MATHML]] as const) {
            const source = `<${tag}></${tag}>`;
            const context = defaultTreeAdapter.createElement(name, namespace, []);
            const result = await htmlnano.minify(source, { ...options, preset: {} });
            expect(result).toBe(source);
            expect(parseFragment(context, result)).toEqual(parseFragment(context, source));
        }
    });

    it('honors XML mode and explicit renderer closing styles', async () => {
        const input = '<svg><path></path></svg><math><mrow></mrow></math>';
        await initIdempotent(input, input, options, { xmlMode: true });
        for (const closingSingleTag of ['slash', 'default', 'tag'] as const) {
            await initIdempotent(input, '<svg><path /></svg><math><mrow /></math>', options, { closingSingleTag });
        }
        await initIdempotent(input, '<svg><path></svg><math><mrow></mrow></math>', options, { singleTags: ['path'] });
    });

    it('records offsets across literal marker comments, Unicode and noscript', async () => {
        const input = '<!doctype html><body>🌐<!--htmlnano:empty-foreign-element-->'
            + '<noscript><svg><path></path></svg></noscript><svg><use href="#id"></use></svg>';
        const html = await htmlnano.minify(input, { preset: {}, ...options, removeAttributeQuotes: true });
        expect(html).toBe(input.replace('<use href="#id"></use>', '<use href=#id />'));
        for (const scriptingEnabled of [true, false]) {
            expect(parse(html, { scriptingEnabled })).toEqual(parse(input, { scriptingEnabled }));
        }
    });

    it('keeps a shared node intact when it also appears in HTML', async () => {
        const [path] = htmlnano.parse('<path></path>');
        const tree = await htmlnano.minifyTree([path, {
            type: 'element', tag: 'svg', attrs: {}, children: [path]
        }], { ...options, preset: {} });
        expect(htmlnano.render(tree)).toBe('<path></path><svg><path></path></svg>');
    });

    it('composes with HTML end-tag omission on the document output path', async () => {
        const input = '<!doctype html><html><head></head><body><ul><li>x</li></ul><svg><path></path></svg></body></html>';
        const output = await htmlnano.minify(input, { ...options, preset: {} });
        expect(output).toBe('<!doctype html><html><head><body><ul><li>x</ul><svg><path /></svg>');
        expect(parse(output)).toEqual(parse(input));
    });
});
