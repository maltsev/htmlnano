import { expect } from 'expect';
import * as htmlnano from 'htmlnano';

describe('[usage]', () => {
    const html = ' <div><!-- foo --><i>Hello</i> <i>world!</i></div> ';
    const minifiedHtml = '<div><i>Hello</i> <i>world!</i></div>';

    it('javascript', () => {
        return htmlnano.process(html).then((result) => {
            expect(result.html).toBe(minifiedHtml);
        });
    });

    it('javascript - pass render options', () => {
        return htmlnano.process('<DIV class="foo"><!-- bar --></DIV>', {}, undefined, {
            lowerCaseTags: true, // parser option
            quoteAllAttributes: false // renderer option
        }).then((result) => {
            expect(result.html).toBe('<div class=foo></div>');
        });
    });

    it('runs the minifier on an existing tree', async () => {
        const { tree } = await htmlnano.process(html, {}, {});
        const result = await htmlnano.createMinifier()(tree);
        expect(htmlnano.render(result, result.options)).toBe(minifiedHtml);
    });
});
