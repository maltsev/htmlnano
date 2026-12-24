// this file has trailing whitespaces that should be kept

import { expect } from 'expect';
import { parse, parseFragment } from 'parse5';
import * as htmlnano from '../../dist/index.mjs';
import safePreset from '../../dist/presets/safe.mjs';
import ampSafePreset from '../../dist/presets/ampSafe.mjs';
import maxPreset from '../../dist/presets/max.mjs';
import { init, initIdempotent } from '../htmlnano.ts';
import type { HtmlnanoOptions } from '../../src/types.js';

describe('removeOptionalTags', () => {
    for (const preset of [safePreset, maxPreset]) {
        for (const scriptingEnabled of [true, false]) {
            it(`preserves the head boundary before noscript with scripting ${scriptingEnabled}`, async () => {
                const input = '<!doctype html><html><head><title>Test</title></head><noscript><iframe></iframe></noscript><body>Content</body></html>';
                const html = await htmlnano.minify(input, { preset, skipConfigLoading: true });
                const errors: string[] = [];
                parse(html, { scriptingEnabled, onParseError: error => errors.push(error.code) });
                expect(errors).toEqual([]);
                expect(parse(html, { scriptingEnabled })).toEqual(parse(input, { scriptingEnabled }));
                expect(html).toContain('</head>');
            });
        }
    }

    for (const tag of ['script', 'style', 'title', 'template', 'meta', 'link']) {
        it(`keeps a following ${tag} outside the head`, async () => {
            const input = `<head><title>Test</title></head><${tag}></${tag}><body>Content</body>`;
            const html = await htmlnano.minify(input, { preset: {}, removeOptionalTags: true, skipConfigLoading: true });
            expect(parse(html)).toEqual(parse(input));
            expect(html).toContain('</head>');
        });
    }

    const options = {
        removeOptionalTags: true
    };

    it('does not create markup or character references across omitted tags', async () => {
        const cases = [
            ['<<body>img src=x onerror=alert(1)></body>', '&lt;img src=x onerror=alert(1)>'],
            ['<<html><head></head><body>img src=x onerror=alert(1)></body></html>', '&lt;img src=x onerror=alert(1)>'],
            ['<body><</body>img src=x onerror=alert(1)>', '&lt;img src=x onerror=alert(1)>'],
            ['&co<body>py;</body>', '&amp;copy;'],
            ['<body>&co</body>py;', '&amp;copy;'],
            ['<body>&not</body>in;', '¬in;'],
            ['<body>&#6</body>5;', '\u00065;'],
            ['<body>&#x3</body>c;', '\u0003c;'],
            ['<body>&#13</body>0;', '<body>&#13;0;'],
            ['<body>&amp;</body>copy;', '&amp;copy;']
        ];
        for (const [input, expected] of cases) {
            await initIdempotent(input, expected, options);
            expect(parseFragment(expected)).toEqual(parseFragment(input));
        }
    });

    it('protects text boundaries when only end tags are omitted', async () => {
        const input = '<body>&co</body>py;';
        const expected = '<body>&amp;copy;';

        await initIdempotent(input, expected, { removeOptionalTags: { removeStartTags: false } });
        expect(parse(expected)).toEqual(parse(input));
    });

    it('keeps encoded whitespace in its original document or table container', async () => {
        for (const whitespace of ['&#32;', '&#x09;', '&NewLine;', '&#32']) {
            const cases = [
                [`<body>${whitespace}text</body>`, `<body>${whitespace}text`],
                [
                    `<head><title>x</title></head>${whitespace}<body>text</body>`,
                    `<head><title>x</title></head>${whitespace === '&#32' ? ' ' : whitespace}text`
                ],
                [
                    `<table><colgroup><col></colgroup>${whitespace}<tbody><tr><td>x</td></tr></tbody></table>`,
                    `<table><colgroup><col></colgroup>${whitespace}<tr><td>x</table>`
                ]
            ];
            for (const [input, expected] of cases) {
                await initIdempotent(input, expected, options);
                expect(parse(expected)).toEqual(parse(input));
            }
        }
    });

    it('preserves apparent optional tags in literal text content', async () => {
        for (const tag of ['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript', 'IFRAME']) {
            const input = `<${tag}><ul><li>one</li><li>two</li></ul><body>text</body></${tag}>`;
            const result = await htmlnano.minify(input, { ...options, preset: {} });

            expect(result).toBe(input);
            expect(parseFragment(result)).toEqual(parseFragment(input));
        }
    });

    it('preserves all apparent tags after plaintext, including ancestor end tags', async () => {
        const input = '<ul><li>before</li></ul><html><body><div><plaintext></plaintext>'
            + '<ul><li>literal</li></ul></div></body></html><ul><li>after</li></ul>';
        const expected = input.replace('<li>before</li>', '<li>before');
        const result = await htmlnano.minify(input, { ...options, preset: {} });

        expect(result).toBe(expected);
        expect(parse(result)).toEqual(parse(input));
    });

    it('does not treat plaintext inside literal or foreign content as a parsing boundary', () => {
        const input = '<IFRAME><plaintext></plaintext><ul><li>literal</li></ul></IFRAME>'
            + '<SVG><plaintext></plaintext><ul><li>foreign</li></ul></SVG>'
            + '<ul><li>after</li></ul>';
        const expected = input.replace('<SVG><plaintext></plaintext>', '<SVG><plaintext />')
            .replace('<li>after</li>', '<li>after');

        return init(input, expected, options);
    });

    it('shouldn\'t omit an optional start tag if the element has attributes', () => {
        const input = `
        <html lang="en">
            <p>Welcome to this example.</p>
        </html>`;
        // Attributes only block the start tag, </html> may still be omitted
        const expected = `
        <html lang="en">
            <p>Welcome to this example.</p>
        `;

        return init(input, expected, options);
    });

    it('true produces the existing output', () => {
        const input = '<html><head><title>Title</title></head><body><p>Hi</p></body></html>';
        const expected = '<title>Title</title><p>Hi';

        return init(input, expected, options);
    });

    it('{ removeStartTags: true } produces the existing output', () => {
        const input = '<html><head><title>Title</title></head><body><p>Hi</p></body></html>';
        const expected = '<title>Title</title><p>Hi';

        return init(input, expected, { removeOptionalTags: { removeStartTags: true } });
    });

    it('attributes still prevent only start-tag omission', () => {
        const input = '<html lang="en"><head class="head"><title>Title</title></head><body class="body"><p>Hi</p></body></html>';
        const expected = '<html lang="en"><head class="head"><title>Title</title><body class="body"><p>Hi';

        return init(input, expected, { removeOptionalTags: { removeStartTags: true } });
    });

    context('{ removeStartTags: false }', () => {
        const conservativeOptions = {
            removeOptionalTags: { removeStartTags: false }
        };

        it('retains structural start tags while omitting eligible end tags', () => {
            const input = '<html><head><title>Title</title></head><body><table><colgroup><col></colgroup><tbody><tr><td>Cell</td></tr></tbody></table></body></html>';
            const expected = '<html><head><title>Title</title><body><table><colgroup><col></colgroup><tbody><tr><td>Cell</table>';

            return init(input, expected, conservativeOptions);
        });

        it('keeps end tags whose omission is blocked by whitespace', () => {
            const input = '<html><head><title>Title</title></head> <body><p>Hi</p></body></html>';
            const expected = '<html><head><title>Title</title></head> <body><p>Hi';

            return init(input, expected, conservativeOptions);
        });

        it('keeps end tags whose omission is blocked by comments', () => {
            const input = '<html><head><title>Title</title></head><body><p>Hi</p></body><!-- inside --></html><!-- after -->';
            const expected = '<html><head><title>Title</title><body><p>Hi</body><!-- inside --></html><!-- after -->';

            return init(input, expected, conservativeOptions);
        });

        it('keeps SVG and MathML end tags explicit', () => {
            const input = '<svg><foreignObject><p>one</p></foreignObject></svg><math><mtext><p>two</p></mtext></math>';

            return init(input, input, conservativeOptions);
        });

        it('respects a non-default closingSingleTag renderer option', () => {
            const input = '<html><head><title>Title</title></head><body><p>Hi</p></body></html>';

            return initIdempotent(input, '<html><head><title>Title</title><body><p>Hi', conservativeOptions, { closingSingleTag: 'slash' });
        });

        it('is idempotent', () => {
            const input = '<html><head><title>Title</title></head><body><table><tbody><tr><td>Cell</td></tr></tbody></table></body></html>';
            const process = (html: string) => htmlnano.minify(html, { ...conservativeOptions, preset: {} });

            return process(input).then(async (first) => {
                expect(await process(first)).toBe(first);
            });
        });
    });

    context('attributes only block the start tag of their own element', () => {
        it('omits the tags of the descendants of an element with attributes', () => {
            const input = '<html class="no-js"><head><title>Title</title></head><body class="page"><ul><li>one</li><li>two</li></ul></body></html>';
            const expected = '<html class="no-js"><title>Title</title><body class="page"><ul><li>one<li>two</ul>';

            return init(input, expected, options);
        });

        it('omits </head> and </body> of elements with attributes', () => {
            const input = '<html><head class="h"><title>Title</title></head><body class="b"><p>Hi</p></body></html>';
            const expected = '<head class="h"><title>Title</title><body class="b"><p>Hi';

            return init(input, expected, options);
        });

        it('omits </tbody> of an element with attributes', () => {
            const input = '<table><tbody class="x"><tr><td>a</td></tr></tbody></table>';
            const expected = '<table><tbody class="x"><tr><td>a</table>';

            return init(input, expected, options);
        });

        it('keeps </colgroup> when attributes prevent omitting the whole element', () => {
            const input = '<table><colgroup class="c"><col></colgroup><tr><td>a</td></tr></table>';
            const expected = '<table><colgroup class="c"><col></colgroup><tr><td>a</table>';

            return init(input, expected, options);
        });
    });

    it('preserves element names when both tags or only the end tag are omitted', async () => {
        const input = '<html><head></head><body><ul><li>one</li></ul></body></html>';
        const tree = htmlnano.parse(input);
        await htmlnano.minifyTree(tree, { ...options, preset: {} });
        const html = htmlnano.render(tree);
        expect(html).toBe('<ul><li>one</ul>');
        expect(parse(html)).toEqual(parse(input));
        const tags: string[] = [];
        htmlnano.walk(tree, (node) => {
            if (node.type === 'element') tags.push(node.tag);
            return node;
        });
        expect(tags).toEqual(['html', 'head', 'body', 'ul', 'li']);
        expect(tree[0]).toMatchObject({ serialization: { omitStartTag: true, omitEndTag: true } });
        expect(htmlnano.render(tree)).toBe(html);
    });

    it('recomputes tag omissions and self-closing syntax after tree edits', async () => {
        const tree = htmlnano.parse('<div><p>x</p></div><svg><g></g></svg>');
        const config = { ...options, preset: {} };
        await htmlnano.minifyTree(tree, config);
        expect(htmlnano.render(tree)).toBe('<div><p>x</div><svg><g /></svg>');
        htmlnano.walkElements(tree, (node) => {
            if (node.tag === 'div') node.children.push(...htmlnano.parse('<span>y</span>'));
            if (node.tag === 'g') node.children.push({ type: 'text', value: 'z' });
        });
        await htmlnano.minifyTree(tree, config);
        expect(htmlnano.render(tree)).toBe('<div><p>x</p><span>y</span></div><svg><g>z</g></svg>');
    });

    it('clears prior omissions on supplied and custom replacement trees when disabled', async () => {
        const input = '<html><head></head><body><p>x</p></body></html>';
        const tree = await htmlnano.minifyTree(htmlnano.parse(input), { ...options, preset: {} });
        expect(htmlnano.render(tree)).toBe('<p>x');
        expect(await htmlnano.minify('', { preset: {}, custom: () => structuredClone(tree) })).toBe(input);
        await htmlnano.minifyTree(tree, { preset: {} });
        expect(htmlnano.render(tree)).toBe(input);
    });

    context('omit optional <html>', () => {
        it('default', () => {
            const input = `
            <html>
                <p>Welcome to this example.</p>
            </html>
            `;

            const expected = `
            
                <p>Welcome to this example.</p>
            
            `;

            return init(input, expected, options);
        });

        it('first thing inside <html> is a comment', () => {
            const input = `
            <html>
                <!-- where is this comment in the DOM? -->
            </html>`;
            const expected = `
            
                <!-- where is this comment in the DOM? -->
            `;

            return init(input, expected, options);
        });

        it('first thing inside <html> is whitespace then comment', () => {
            const input = '<html> <!-- where is this comment in the DOM? --><p>Hi</p></html>';
            const expected = ' <!-- where is this comment in the DOM? --><p>Hi</p>';

            return init(input, expected, options);
        });

        it('<html> is not immediately followed by a comment', () => {
            const input = `
            <html>
                <p>Welcome to this example.</p>
            </html><!-- where is this comment in the DOM? -->`;

            return init(input, input, options);
        });

        it('<html> followed by whitespace then comment', () => {
            const input = '<html><p>Hi</p></html> <!-- comment -->';
            const expected = '<p>Hi</p> <!-- comment -->';

            return init(input, expected, options);
        });
    });

    context('omit optional <head>', () => {
        it('<head> has elements', () => {
            const input = '<head><title>Title</title>';
            const expected = '<title>Title</title>';

            return init(input, expected, options);
        });

        it('<head> first child is whitespace', () => {
            const input = '<head> <title>Title</title></head>';
            // The start tag has to stay, but nothing follows </head>
            const expected = '<head> <title>Title</title>';

            return init(input, expected, options);
        });

        it('<head> surrouned by whitespaces', () => {
            const input = `
            <!DOCTYPE HTML>
            <html>
                <!-- prevent <html> being removed -->
                <head>
                    <title>Hello</title>
                </head>
            </html>`;
            const expected = `
            <!DOCTYPE HTML>
            
                <!-- prevent <html> being removed -->
                <head>
                    <title>Hello</title>
                </head>
            `;

            return init(input, expected, options);
        });

        it('<head> containing only whitespace', () => {
            const input = `
            <!DOCTYPE HTML>
            <html>
                <!-- prevent <html> being removed -->
                <head>
    
                </head></html>`;

            const expected = `
            <!DOCTYPE HTML>
            
                <!-- prevent <html> being removed -->
                <head>
    
                `;

            return init(input, expected, options);
        });

        it('the first node inside <head> element is text', () => {
            const input = `
            <!DOCTYPE HTML>
            <html><!-- prevent <html> being removed --><head>Example</head></html>`;
            const expected = `
            <!DOCTYPE HTML>
            <html><!-- prevent <html> being removed --><head>Example`;

            return init(input, expected, options);
        });

        it('<head> is followed by whitespaces', () => {
            const input = `
            <!DOCTYPE HTML>
            <html><!-- prevent <html> being removed --><head></head>
            </html>`;
            const expected = `
            <!DOCTYPE HTML>
            <html><!-- prevent <html> being removed --><head></head>
            `;

            return init(input, expected, options);
        });

        it('<head> is followed by comment', () => {
            const input = `
            <!DOCTYPE HTML>
            <html><!-- prevent <html> being removed --><head></head><!-- prevent <html> being removed -->
            </html>`;
            const expected = `
            <!DOCTYPE HTML>
            <html><!-- prevent <html> being removed --><head></head><!-- prevent <html> being removed -->
            `;

            return init(input, expected, options);
        });
    });

    context('omit optional <body>', () => {
        it('default', () => {
            const input = `
            <body>
                <p>htmlnano</p>
            </body>
            `;

            // There is whitespace after <body>, thus its start tag can't be omitted
            const expected = `
            <body>
                <p>htmlnano</p>
            
            `;

            return init(input, expected, options);
        });

        it('no white spaces nearby', () => {
            const input = '<body><p>htmlnano</p></body>';
            const expected = '<p>htmlnano';

            return init(input, expected, options);
        });

        it('empty <body>', () => {
            const input = '<body></body>';
            const expected = '';

            return init(input, expected, options);
        });

        it('keeps whitespace-only document sections in their original DOM location', async () => {
            const input = '<html><head> \n</head><body> \t</body></html>';
            const expected = '<head> \n<body> \t';
            const result = await htmlnano.minify(input, { ...options, preset: {} });

            expect(result).toBe(expected);
            expect(parse(result)).toEqual(parse(input));
        });

        it('keeps body content that would otherwise be parsed in the head', async () => {
            const contents = [
                '<base href="x">', '<basefont></basefont>', '<bgsound></bgsound>',
                '<title>body title</title>', '<noframes><p>fallback</p></noframes>',
                '<noscript><p>fallback</p></noscript>'
            ];
            for (const content of contents) {
                const input = `<html><head><title>head</title></head><body>${content}</body></html>`;
                const expected = `<title>head</title><body>${content}`;

                await initIdempotent(input, expected, options);
                for (const scriptingEnabled of [true, false]) {
                    expect(parse(expected, { scriptingEnabled })).toEqual(parse(input, { scriptingEnabled }));
                }
            }
        });

        it('keeps structural tags when unwrapping exposes boundary comments', () => {
            const input = '<body><span><!-- inside --></span></body><span><!-- outside --></span>';
            return init(input, '<body><!-- inside --></body><!-- outside -->', {
                ...options,
                custom(tree) {
                    htmlnano.walk(tree, node => node.type === 'element' && node.tag === 'span' ? node.children : node);
                    return tree;
                }
            });
        });

        it('first child meta keeps the <body> start tag', () => {
            const input = '<body><meta charset="utf-8"><p>htmlnano</p></body>';
            const expected = '<body><meta charset="utf-8"><p>htmlnano';

            return init(input, expected, options);
        });

        it('first child link keeps the <body> start tag', () => {
            const input = '<body><link rel="stylesheet"><p>htmlnano</p></body>';
            const expected = '<body><link rel="stylesheet"><p>htmlnano';

            return init(input, expected, options);
        });

        it('first child script keeps the <body> start tag', () => {
            const input = '<body><script></script><p>htmlnano</p></body>';
            const expected = '<body><script></script><p>htmlnano';

            return init(input, expected, options);
        });

        it('first child template keeps the <body> start tag', () => {
            const input = '<body><template></template><p>htmlnano</p></body>';
            const expected = '<body><template></template><p>htmlnano';

            return init(input, expected, options);
        });

        it('first child comment keeps the <body> start tag', () => {
            const input = '<body><!-- comment --><p>htmlnano</p></body>';
            const expected = '<body><!-- comment --><p>htmlnano';

            return init(input, expected, options);
        });

        it('<body> followed by comment keeps its end tag', () => {
            const input = '<body><p>htmlnano</p></body><!-- comment -->';
            const expected = '<body><p>htmlnano</body><!-- comment -->';

            return init(input, expected, options);
        });

        it('<body> followed by whitespace can be omitted', () => {
            const input = '<body><p>htmlnano</p></body> \n';
            const expected = '<p>htmlnano \n';

            return init(input, expected, options);
        });
    });

    it('html spec example 1', () => {
        const input = `
<!DOCTYPE HTML>
<html>
    <head>
        <title>Hello</title>
    </head>
    <body>
        <p>Welcome to this example.</p>
    </body>
</html>`;
        // <head> keeps both tags because it is surrounded by whitespace, and
        // <body> keeps its start tag for the same reason
        const expected = `
<!DOCTYPE HTML>

    <head>
        <title>Hello</title>
    </head>
    <body>
        <p>Welcome to this example.</p>
    
`;

        return init(input, expected, options);
    });

    it('html spec example 2', () => {
        const input = '<!DOCTYPE HTML><html><head><title>Hello</title></head><body><p>Welcome to this example.</p></body></html>';
        const expected = '<!DOCTYPE HTML><title>Hello</title><p>Welcome to this example.';

        return init(input, expected, options);
    });

    context('omit optional <colgroup>', () => {
        it('default', () => {
            const input = '<colgroup><col><col><col></colgroup>';
            const expected = '<col><col><col>';

            return init(input, expected, options);
        });

        it('empty <colgroup>', () => {
            const input = '<colgroup></colgroup>';

            return init(input, input, options);
        });

        it('first child node is not <col>', () => {
            const input = '<colgroup><div></div><col><col></colgroup>';

            return init(input, input, options);
        });

        it('first child is whitespace then <col>', () => {
            const input = '<colgroup> <col></colgroup>';

            return init(input, input, options);
        });

        it('<colgroup> followed by comment', () => {
            const input = '<colgroup><div></div><col><col></colgroup><!-- comment -->';

            return init(input, input, options);
        });

        it('<colgroup> with comment after keeps tag', () => {
            const input = '<colgroup><col></colgroup><!-- comment -->';

            return init(input, input, options);
        });

        it('<colgroup> followed by space', () => {
            const input = '<colgroup><div></div><col><col></colgroup> ';

            return init(input, input, options);
        });

        it('<colgroup> preceded by <colgroup>', () => {
            const input = '<colgroup><col></colgroup><colgroup><col></colgroup>';
            const expected = '<col><colgroup><col></colgroup>';

            return init(input, expected, options);
        });
    });

    context('omit optional <tbody>', () => {
        it('omit <tbody>', () => {
            const input = '<table><tbody><tr></tr></tbody></table>';
            const expected = '<table><tr></table>';

            return init(input, expected, options);
        });

        it('<tbody> followed by another <tbody>', () => {
            const input = '<table><tbody><tr></tr></tbody><tbody><tr></tr></tbody></table>';
            // The second <tbody> is preceded by a <tbody> whose end tag has been
            // omitted, so its own start tag has to stay
            const expected = '<table><tr><tbody><tr></table>';

            return init(input, expected, options);
        });

        it('<tbody> followed by <tfoot>', () => {
            const input = '<table><tbody><tr></tr></tbody><tfoot></tfoot></table>';
            const expected = '<table><tr><tfoot></table>';

            return init(input, expected, options);
        });

        it('empty <tbody>', () => {
            const input = '<tbody></tbody>';

            return init(input, input, options);
        });

        it('<tbody> preceded by <thead>', () => {
            const input = '<table><thead></thead><tbody><tr></tr></tbody></table>';
            const expected = '<table><thead></thead><tr></table>';

            return init(input, expected, options);
        });

        it('first child is whitespace then <tr>', () => {
            const input = '<table><tbody> <tr></tr></tbody></table>';
            const expected = '<table><tbody> <tr></table>';

            return init(input, expected, options);
        });

        it('first child is comment keeps the <tbody> start tag', () => {
            const input = '<table><tbody><!-- comment --><tr></tr></tbody></table>';
            const expected = '<table><tbody><!-- comment --><tr></table>';

            return init(input, expected, options);
        });
    });

    context('omit optional end tags', () => {
        it('</li> before another <li> and at the end of the list', () => {
            const input = '<ul><li>one</li><li>two</li></ul>';
            const expected = '<ul><li>one<li>two</ul>';

            return init(input, expected, options);
        });

        it('keeps </li> when the next sibling is not an <li>', () => {
            const input = '<ul><li>one</li>text<li>two</li></ul>';
            const expected = '<ul><li>one</li>text<li>two</ul>';

            return init(input, expected, options);
        });

        it('keeps </li> when whitespace separates the list items', () => {
            const input = '<ul><li>one</li> <li>two</li></ul>';
            const expected = '<ul><li>one</li> <li>two</ul>';

            return init(input, expected, options);
        });

        it('keeps </li> when a comment separates the list items', () => {
            const input = '<ul><li>one</li><!-- c --><li>two</li></ul>';
            const expected = '<ul><li>one</li><!-- c --><li>two</ul>';

            return init(input, expected, options);
        });

        it('omits </li> of an element with attributes', () => {
            const input = '<ul><li class="a">one</li><li>two</li></ul>';
            const expected = '<ul><li class="a">one<li>two</ul>';

            return init(input, expected, options);
        });

        it('</p> before a listed block element', () => {
            const input = '<div><p>one</p><div>two</div><p>three</p></div>';
            const expected = '<div><p>one<div>two</div><p>three</div>';

            return init(input, expected, options);
        });

        it('keeps </p> before an element that does not close it', () => {
            const input = '<div><p>one</p><span>two</span></div>';

            return init(input, input, options);
        });

        it('keeps </p> inside the parents listed by the specification', () => {
            const input = '<a><p>one</p></a><del><p>two</p></del><video><p>three</p></video>';

            return init(input, input, options);
        });

        it('keeps </p> inside a parent that would not close it', () => {
            const input = '<span><p>one</p></span><my-widget><p>two</p></my-widget>';

            return init(input, input, options);
        });

        it('keeps </p> when it is the last child of a table cell', () => {
            const input = '<table><tr><td><p>one</p></td><th><p>two</p></th></tr>'
                + '<tr><td>three</td></tr></table>';
            const expected = '<table><tr><td><p>one</p><th><p>two</p>'
                + '<tr><td>three</table>';

            return init(input, expected, options);
        });

        it('keeps </p> before a <table> in a document without a doctype', () => {
            const input = '<div><p>one</p><table><tr><td>x</td></tr></table></div>';
            const expected = '<div><p>one</p><table><tr><td>x</table></div>';

            return init(input, expected, options);
        });

        it('omits </p> before a <table> in a no-quirks document', () => {
            const input = '<!doctype html><div><p>one</p><table><tr><td>x</td></tr></table></div>';
            const expected = '<!doctype html><div><p>one<table><tr><td>x</table></div>';

            return init(input, expected, options);
        });

        it('keeps </p> when an HTML5 doctype is late or malformed', async () => {
            const prefixes = [
                '<div></div><!doctype html>',
                'text<!doctype html>',
                '<!doctype other><!doctype html>',
                '<!doctype html\u00a0>',
                '<!doctype\u00a0html>',
                '<!doctype html\v>'
            ];
            for (const prefix of prefixes) {
                const input = prefix + '<div><p>one</p><table></table></div>';

                await initIdempotent(input, input, options);
                expect(parse(input).mode).toBe('quirks');
            }
        });

        it('recognizes an HTML5 doctype after initial whitespace and comments', async () => {
            const input = ' \n<!-- before --><!DOCTYPE\tHTML\f><div><p>one</p><table></table></div>';
            const expected = input.replace('</p>', '');

            await initIdempotent(input, expected, options);
            expect(parse(expected)).toEqual(parse(input));
            expect(parse(expected).mode).toBe('no-quirks');
        });

        it('</dt> and </dd>', () => {
            const input = '<dl><dt>one</dt><dd>two</dd><dt>three</dt><dd>four</dd></dl>';
            const expected = '<dl><dt>one<dd>two<dt>three<dd>four</dl>';

            return init(input, expected, options);
        });

        it('keeps </dt> when it is the last child of the list', () => {
            const input = '<dl><dd>one</dd><dt>two</dt></dl>';
            const expected = '<dl><dd>one<dt>two</dt></dl>';

            return init(input, expected, options);
        });

        it('</rt> and </rp>', () => {
            const input = '<ruby>base<rp>(</rp><rt>note</rt><rp>)</rp></ruby>';
            const expected = '<ruby>base<rp>(<rt>note<rp>)</ruby>';

            return init(input, expected, options);
        });

        it('</option> and </optgroup>', () => {
            const input = '<select><optgroup label="a"><option>one</option><option>two</option></optgroup><optgroup label="b"><option>three</option></optgroup></select>';
            const expected = '<select><optgroup label="a"><option>one<option>two<optgroup label="b"><option>three</select>';

            return init(input, expected, options);
        });

        it('keeps table container end tags while omitting </tr>, </th> and </td>', () => {
            const input = '<table><caption>c</caption><thead><tr><th>a</th><th>b</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>';
            const expected = '<table><caption>c</caption><thead><tr><th>a<th>b</thead><tr><td>1<td>2</table>';

            return init(input, expected, options);
        });

        it('keeps </caption> when it is followed by whitespace', () => {
            const input = '<table><caption>c</caption> <tr><td>1</td></tr></table>';
            const expected = '<table><caption>c</caption> <tr><td>1</table>';

            return init(input, expected, options);
        });

        it('keeps </thead> when it is not followed by <tbody> or <tfoot>', () => {
            const input = '<table><thead><tr><th>a</th></tr></thead><tr><td>1</td></tr></table>';
            const expected = '<table><thead><tr><th>a</thead><tr><td>1</table>';

            return init(input, expected, options);
        });

        it('</tfoot> at the end of the table', () => {
            const input = '<table><tbody><tr><td>1</td></tr></tbody><tfoot><tr><td>2</td></tr></tfoot></table>';
            const expected = '<table><tr><td>1<tfoot><tr><td>2</table>';

            return init(input, expected, options);
        });

        it('keeps end tags when the parent may not contain the element', () => {
            const input = '<div><td>1</td></div><div><li>2</li></div><ruby><option>3</option></ruby>';

            return init(input, input, options);
        });

        it('keeps end tags inside foreign content', () => {
            const input = '<svg><foreignObject><p>one</p></foreignObject></svg>';

            return init(input, input, options);
        });

        it('keeps end tags at the top level, where the parent is unknown', () => {
            const input = '<li>one</li>';

            return init(input, input, options);
        });

        it('keeps top-level ruby end tags for fragment-context parsing', () => {
            const input = '<rb>base</rb><rt>note</rt><rp>(</rp><rt>fallback</rt><rp>)</rp>';

            return init(input, input, options);
        });

        it('omits end tags when the renderer closes void elements itself', () => {
            const input = '<ul><li>one</li><li>two</li></ul>';

            return init(input, '<ul><li>one<li>two</ul>', options, { closingSingleTag: 'slash' });
        });
    });

    context('context-dependent end tags', () => {
        const cases = [
            '<div><rt>one</rt><rt>two</rt></div>',
            '<span><rp>(</rp><rt>note</rt><rp>)</rp></span>',
            '<rtc><rt>one</rt><rt>two</rt></rtc>',
            '<optgroup>one</optgroup><optgroup>two</optgroup>',
            '<div><optgroup>one</optgroup><optgroup>two</optgroup></div>'
        ];
        const configurations: Array<[string, HtmlnanoOptions]> = [
            ['full removal', options],
            ['end tags only', { removeOptionalTags: { removeStartTags: false } }],
            ['safe', safePreset],
            ['ampSafe', ampSafePreset]
        ];

        for (const [name, configuration] of configurations) {
            for (const input of cases) {
                it(`${name} preserves ${input}`, () => {
                    return initIdempotent(input, input, configuration);
                });
            }
        }
    });

    context('safe preset composition', () => {
        const safeOptions = safePreset as HtmlnanoOptions;

        it('omits tags after earlier modules remove whitespace between document sections', () => {
            const input = '<html><head><title>x</title></head> \n <body><p>y</p></body></html>';
            const expected = '<html><head><title>x</title><body><p>y';

            return initIdempotent(input, expected, safeOptions);
        });

        it('omits </li> after a removable comment disappears', () => {
            const input = '<ul><li>one</li><!-- removable --><li>two</li></ul>';
            const expected = '<ul><li>one<li>two</ul>';

            return initIdempotent(input, expected, safeOptions);
        });

        it('keeps </li> when a preserved comment blocks omission', () => {
            const input = '<ul><li>one</li><!--! keep --><li>two</li></ul>';
            const expected = '<ul><li>one</li><!--! keep --><li>two</ul>';

            return initIdempotent(input, expected, safeOptions);
        });

        it('omits stable list and definition-list end tags', () => {
            const input = '<ul><li>one</li><li>two</li></ul>'
                + '<dl><dt>term</dt><dd>definition</dd><dt>term2</dt><dd>definition2</dd></dl>';
            const expected = '<ul><li>one<li>two</ul>'
                + '<dl><dt>term<dd>definition<dt>term2<dd>definition2</dl>';

            return initIdempotent(input, expected, safeOptions);
        });

        it('omits stable ruby, option, and optgroup end tags', () => {
            const input = '<ruby>base<rp>(</rp><rt>note</rt><rp>)</rp></ruby>'
                + '<select><optgroup label="a"><option value="1">one</option>'
                + '<option value="2">two</option></optgroup><optgroup label="b">'
                + '<option>three</option></optgroup></select>';
            const expected = '<ruby>base<rp>(<rt>note<rp>)</ruby>'
                + '<select><optgroup label=a><option value=1>one<option value=2>two'
                + '<optgroup label=b><option>three</select>';

            return initIdempotent(input, expected, safeOptions);
        });

        it('keeps parser-sensitive table containers and omits stable cell and row end tags', () => {
            const input = '<table><caption>cap</caption><colgroup><col></colgroup>'
                + '<thead><tr><th>a</th><th>b</th></tr></thead>'
                + '<tbody><tr><td>1</td><td>2</td></tr></tbody>'
                + '<tfoot><tr><td>3</td><td>4</td></tr></tfoot></table>';
            const expected = '<table><caption>cap</caption><colgroup><col></colgroup>'
                + '<thead><tr><th>a<th>b</thead><tbody><tr><td>1<td>2</tbody>'
                + '<tfoot><tr><td>3<td>4</table>';

            return initIdempotent(input, expected, safeOptions);
        });

        it('uses normalized HTML5 doctypes for no-quirks </p> omission', () => {
            const input = '<!DOCTYPE HTML><div><p>one</p>'
                + '<table><tr><td>x</td></tr></table></div>';
            const expected = '<!doctype html><div><p>one<table><tr><td>x</table></div>';

            return initIdempotent(input, expected, safeOptions);
        });

        it('preserves quirks doctypes and the mode-dependent </p> tag', () => {
            const input = '<!DOCTYPE HTML PUBLIC "-//W3O//DTD W3 HTML Strict 3.0//EN//">'
                + '<div><p>one</p><table><tr><td>x</td></tr></table></div>';
            const expected = '<!DOCTYPE HTML PUBLIC "-//W3O//DTD W3 HTML Strict 3.0//EN//">'
                + '<div><p>one</p><table><tr><td>x</table></div>';

            return initIdempotent(input, expected, safeOptions);
        });

        it('keeps optional HTML end tags explicit throughout foreign content', () => {
            const input = '<svg><foreignObject><p>one</p><ul><li>a</li><li>b</li></ul>'
                + '</foreignObject></svg><math><mtext><p>two</p></mtext></math>';

            return initIdempotent(input, input, safeOptions);
        });

        it('honors closingSingleTag without creating unstable end-tag omissions', () => {
            const input = '<ul><li>one</li><li>two</li></ul><img src="x">';
            const expected = '<ul><li>one<li>two</ul><img src=x />';

            return initIdempotent(input, expected, safeOptions, { closingSingleTag: 'slash' });
        });
    });

    it('html spec example 3', () => {
        const input = `
<table>
 <caption>37547 TEE Electric Powered Rail Car Train Functions (Abbreviated)</caption>
 <colgroup><col><col><col></colgroup>
 <thead>
  <tr>
   <th>Function</th>
   <th>Control Unit</th>
   <th>Central Station</th>
  </tr>
 </thead>
 <tbody>
  <tr>
   <td>Headlights</td>
   <td>✔</td>
   <td>✔</td>
  </tr>
  <tr>
   <td>Interior Lights</td>
   <td>✔</td>
   <td>✔</td>
  </tr>
  <tr>
   <td>Electric locomotive operating sounds</td>
   <td>✔</td>
   <td>✔</td>
  </tr>
  <tr>
   <td>Engineer's cab lighting</td>
   <td></td>
   <td>✔</td>
  </tr>
  <tr>
   <td>Station Announcements - Swiss</td>
   <td></td>
   <td>✔</td>
  </tr>
 </tbody>
</table>`;
        // Every element here is followed by whitespace, which the specification
        // does not allow the end tags to be omitted in front of
        const expected = `
<table>
 <caption>37547 TEE Electric Powered Rail Car Train Functions (Abbreviated)</caption>
 <colgroup><col><col><col></colgroup>
 <thead>
  <tr>
   <th>Function</th>
   <th>Control Unit</th>
   <th>Central Station</th>
  </tr>
 </thead>
 <tbody>
  <tr>
   <td>Headlights</td>
   <td>✔</td>
   <td>✔</td>
  </tr>
  <tr>
   <td>Interior Lights</td>
   <td>✔</td>
   <td>✔</td>
  </tr>
  <tr>
   <td>Electric locomotive operating sounds</td>
   <td>✔</td>
   <td>✔</td>
  </tr>
  <tr>
   <td>Engineer's cab lighting</td>
   <td></td>
   <td>✔</td>
  </tr>
  <tr>
   <td>Station Announcements - Swiss</td>
   <td></td>
   <td>✔</td>
  </tr>
 </tbody>
</table>`;

        return init(input, expected, options);
    });
    it('keeps closingSingleTag local to the tree when reusing options', async () => {
        const settings = Object.freeze({});
        const first = await htmlnano.minifyTree(htmlnano.parse('<ul><li>one</li><li>two</li></ul>'), { ...options, preset: {}, processOptions: settings });
        expect(htmlnano.render(first)).toBe('<ul><li>one<li>two</ul>');
        expect(first).not.toHaveProperty('options');
        expect(settings).not.toHaveProperty('closingSingleTag');

        const input = '<div><p>hi</p><img src="x.png"><br></div>';
        const second = await htmlnano.minify(input, { ...options, preset: {}, processOptions: settings });
        expect(second).toBe(input);
    });
});
