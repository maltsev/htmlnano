const { expect } = require('expect') as typeof import('expect');
const htmlnano = require('htmlnano') as typeof import('../dist/index.js');

describe('[commonjs usage]', () => {
    const html = ' <div><!-- foo --><i>Hello</i> <i>world!</i></div> ';
    const minifiedHtml = '<div><i>Hello</i> <i>world!</i></div>';

    it('javascript', () => {
        return htmlnano.process(html).then((result) => {
            expect(result.html).toBe(minifiedHtml);
        });
    });

    it('runs the minifier on an existing tree', async () => {
        const { tree } = await htmlnano.process(html, {}, {});
        const result = await htmlnano.createMinifier()(tree);
        expect(htmlnano.render(result, result.options)).toBe(minifiedHtml);
    });

    it('preserves literal textarea content with the exported parser', async () => {
        const html = '<textarea><input disabled="disabled"></textarea>';
        expect((await htmlnano.process(html)).html).toBe(html);
        expect((await htmlnano.process(htmlnano.parser(html))).html).toBe(html);
    });

    it('minifyHtmlTemplate module', () => {
        return htmlnano.process('<template> <div>Hello</div> </template>').then((result) => {
            expect(result.html).toBe('<template><div>Hello</div></template>');
        });
    });

    it('minifyHtmlTemplate module - raw text template', () => {
        return htmlnano.process('<script type="text/html"> <div>  <b>Hi</b>  </div> </script>', {
            collapseWhitespace: 'conservative',
            minifyHtmlTemplate: true
        }).then((result) => {
            expect(result.html).toBe('<script type=text/html><div> <b>Hi</b> </div></script>');
        });
    });

    it('minifyConditionalComments module', () => {
        return htmlnano.process('<!--[if IE 6]><p>You are   using IE 6</p><![endif]-->', {
            collapseWhitespace: 'conservative',
            minifyConditionalComments: true
        }).then((result) => {
            expect(result.html).toBe('<!--[if IE 6]><p>You are using IE 6</p><![endif]-->');
        });
    });
});
