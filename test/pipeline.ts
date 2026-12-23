import { expect } from 'expect';
import { parse, serialize } from 'parse5';
import { parser, presets, process, render } from '../dist/index.mjs';
import type { HtmlnanoOptions } from '../dist/index.mjs';

describe('module pipeline', () => {
    for (const name of ['safe', 'ampSafe', 'max'] as const) {
        it(`keeps ${name} independent of preset key order`, async () => {
            const input = '<!DOCTYPE html><html class=""><head>'
                + '<style>.used { color: #ff0000 }</style><style>.unused { color: blue }</style>'
                + '</head><body><ul><li class="used">one</li><li>two</li></ul>'
                + '<script>var a = 1;</script><script>var b = 2;</script></body></html>';
            const preset = presets[name];
            const reversed = Object.fromEntries(Object.entries(preset).reverse());
            const options = { skipConfigLoading: true };
            const expected = await process(input, options, preset);
            const actual = await process(input, options, reversed);
            expect(actual.html).toBe(expected.html);
            const explicit = await process(input, { ...options, removeOptionalTags: false }, preset);
            expect(serialize(parse(actual.html))).toBe(serialize(parse(explicit.html)));
        });
    }

    it('decodes attributes before classifying script content in either option order', async () => {
        const input = '<script TYPE="application&#47;json">{ "x": 1 }</script>';
        for (const options of [
            { minifyJson: true, minifyCharacterReferences: true },
            { minifyCharacterReferences: true, minifyJson: true }
        ]) {
            const result = await process(input, { ...options, skipConfigLoading: true }, {});
            expect(result.html).toBe('<script type="application/json">{"x":1}</script>');
        }
    });

    it('awaits CSS analysis and plugin replacements before visitors and tag omission', async () => {
        const replacement = '<html class=""><head></head><body><ul><li>a</li></ul></body></html>';
        const options: HtmlnanoOptions = {
            skipConfigLoading: true,
            custom: [
                async (tree, resolved, context) => {
                    expect(context.options).toBe(resolved);
                    expect(render(tree)).toBe('<p>one</p><p>two</p>');
                    await Promise.resolve();
                    return parser(replacement);
                },
                (tree) => {
                    expect(render(tree)).toBe(replacement);
                    tree.unshift({ type: 'doctype', value: '<!doctype html>' });
                }
            ],
            removeOptionalTags: true,
            removeEmptyAttributes: true,
            removeUnusedCss: { tool: 'purgeCSS' }
        };
        const input = '<style>.unused{color:red}</style><p>one</p><p>two</p>';
        const result = await process(input, options, {});
        expect(result.html).toBe('<!doctype html><ul><li>a</ul>');
        expect(serialize(parse(result.html))).toBe(serialize(parse('<!doctype html>' + replacement.replace(' class=""', ''))));
    });
});
