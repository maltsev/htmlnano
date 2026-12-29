import { expect } from 'expect';
import { parse, presets } from '../dist/index.mjs';
import * as htmlnano from '../dist/index.mjs';

describe('textarea parsing', () => {
    const inputs = [
        '<textarea><b>x</textarea>',
        '<textarea><a href="x">y</a></textarea>',
        '<textarea><div class="a  b"></div></textarea>',
        '<textarea><input disabled="disabled"></textarea>',
        '<textarea><input></textarea>',
        '<textarea><input autofocus onfocus="alert(1)"></textarea>',
        '<textarea><!-- literal --><script> alert(1) </script></textarea>',
        '<textarea>\n  <b>x\n\t </textarea>',
        '<textarea>&lt;input&gt;&amp;copy;&#10;  </textarea>',
        '<TEXTAREA><input disabled="disabled"></TEXTAREA>',
        '<textarea><textarea>nested</textarea>',
        '<textarea></textareax><input></textarea>',
        '<textarea><input></textarea><textarea><b>x</textarea>'
    ];

    for (const parsed of [false, true]) {
        context(parsed ? 'parsed input' : 'string input', () => {
            for (const [name, preset] of Object.entries({ disabled: {}, ...presets })) {
                for (const input of inputs) {
                    it(`preserves literal content with ${name}: ${JSON.stringify(input)}`, async () => {
                        const options = { skipConfigLoading: true };
                        async function run(html: string): Promise<string> {
                            if (parsed) return htmlnano.render(await htmlnano.minifyTree(parse(html), { ...options, preset }));
                            return htmlnano.minify(html, { ...options, preset });
                        }

                        const output = await run(input);
                        expect(output).toBe(input);
                        expect(await run(output)).toBe(output);
                    });
                }
            }
        });
    }

    it('continues minifying textarea attributes and surrounding markup', async () => {
        const input = '<textarea class="a  b" disabled="disabled"><input disabled="disabled"></textarea>'
            + '<input disabled="disabled"><!-- remove -->';
        const expected = '<textarea class="a b" disabled><input disabled="disabled"></textarea><input disabled>';

        expect(await htmlnano.minify(input)).toBe(expected);
        expect(htmlnano.render(await htmlnano.minifyTree(parse(input)), { quoteAllAttributes: false })).toBe(expected);
    });

    it('accepts caller-supplied nodes without parsing text as markup', async () => {
        const input = '<input disabled="disabled">';
        const result = await htmlnano.minifyTree([{ type: 'text', value: input }], {
            preset: {},
            collapseBooleanAttributes: true
        });
        expect(htmlnano.render(result)).toBe(input);
    });

    it('passes XML options to the parser', async () => {
        const input = '<textarea><div class="a  b"></div></textarea>';
        const result = await htmlnano.minify(input, { preset: {}, processOptions: { xmlMode: true }, collapseAttributeWhitespace: true });
        expect(result).toBe('<textarea><div class="a b"></div></textarea>');
    });
});
