import { expect } from 'expect';
import * as htmlnano from 'htmlnano';

describe('[usage]', () => {
    const html = ' <div><!-- foo --><i>Hello</i> <i>world!</i></div> ';
    const minifiedHtml = '<div><i>Hello</i> <i>world!</i></div>';

    it('returns a string using the safe preset by default', async () => {
        expect(await htmlnano.minify(html)).toBe(minifiedHtml);
    });

    it('accepts parser and render settings together', async () => {
        const output = await htmlnano.minify('<DIV class="foo"><!-- bar --></DIV>', {
            processOptions: { lowerCaseTags: true, quoteAllAttributes: false }
        });
        expect(output).toBe('<div class=foo></div>');
    });

    it('rejects inputs sent to the wrong entry point', async () => {
        // @ts-expect-error String input only.
        await expect(htmlnano.minify([])).rejects.toThrow(TypeError);
        // @ts-expect-error Array input only.
        await expect(htmlnano.minifyTree(html)).rejects.toThrow(TypeError);
    });

    it('keeps the original array when a custom module replaces the root', async () => {
        const tree = htmlnano.parse(html);
        const options = {
            preset: {},
            custom: () => htmlnano.parse('<b class="">replacement</b>'),
            removeEmptyAttributes: true
        };
        await htmlnano.minifyTree(tree, options);
        expect(htmlnano.render(tree)).toBe('<b>replacement</b>');
        expect(await htmlnano.minify(html, options)).toBe(htmlnano.render(tree));
    });

    it('runs the minifier on an existing tree', async () => {
        const tree = htmlnano.parse(html);
        const result = await htmlnano.minifyTree(tree);
        expect(htmlnano.render(result)).toBe(minifiedHtml);
    });
});
