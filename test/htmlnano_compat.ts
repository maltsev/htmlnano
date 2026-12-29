const { expect } = require('expect') as typeof import('expect');
const htmlnano = require('htmlnano') as typeof import('../dist/index.js');

describe('[commonjs usage]', () => {
    const html = ' <div><!-- foo --><i>Hello</i> <i>world!</i></div> ';
    const minifiedHtml = '<div><i>Hello</i> <i>world!</i></div>';

    it('javascript', () => {
        return htmlnano.minify(html).then((result) => {
            expect(result).toBe(minifiedHtml);
        });
    });

    it('runs the minifier on an existing tree', async () => {
        const tree = htmlnano.parse(html);
        const result = await htmlnano.minifyTree(tree);
        expect(htmlnano.render(result)).toBe(minifiedHtml);
    });

    it('preserves literal textarea content with the exported parser', async () => {
        const html = '<textarea><input disabled="disabled"></textarea>';
        expect(await htmlnano.minify(html)).toBe(html);
        expect(htmlnano.render(await htmlnano.minifyTree(htmlnano.parse(html)))).toBe(html);
    });

    it('minifyHtmlTemplate module', () => {
        return htmlnano.minify('<template> <div>Hello</div> </template>').then((result) => {
            expect(result).toBe('<template><div>Hello</div></template>');
        });
    });

    it('minifyHtmlTemplate module - raw text template', () => {
        return htmlnano.minify('<script type="text/html"> <div>  <b>Hi</b>  </div> </script>', {
            collapseWhitespace: 'conservative',
            minifyHtmlTemplate: true
        }).then((result) => {
            expect(result).toBe('<script type=text/html><div> <b>Hi</b> </div></script>');
        });
    });

    it('minifyConditionalComments module', () => {
        return htmlnano.minify('<!--[if IE 6]><p>You are   using IE 6</p><![endif]-->', {
            collapseWhitespace: 'conservative',
            minifyConditionalComments: true
        }).then((result) => {
            expect(result).toBe('<!--[if IE 6]><p>You are using IE 6</p><![endif]-->');
        });
    });
});
