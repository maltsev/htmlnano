import { readFileSync } from 'node:fs';
import { init } from '../htmlnano.ts';
import type { HtmlnanoOptions } from '../../src/types.js';
import safePreset from '../../dist/presets/safe.mjs';
import maxPreset from '../../dist/presets/max.mjs';

describe('collapseWhitespace', () => {
    const html = ` <div>
    <p>      Hello world	</p>
    <pre>   <code>	posthtml    htmlnano     </code>	</pre>
    <code>	posthtml    htmlnano     </code>
            <b> hello  world! </b>  <a>other link
    </a>
    Example   </div>  `;

    const spaceInsideTextNodeHtml = `
<div>
    <span> lorem
        <span>
            iorem
        </span>
    </span>
</div>
<div>
    lorem
    <span>
        opren
    </span>
</div>
`;

    const documentationHtml = `<div>
    hello  world!
    	<a href="#">answer</a>
    <style>div  { color: red; }  </style>
		<main></main>
</div>`;

    const inviolateTags = 'comments, <script>, <style>, <pre>, <textarea>';
    const inviolateTagsHtml = `<script> alert() </script>  <style>.foo  {}</style> <pre> hello <b> , </b> </pre>
      <div> <!--  hello   world  --> </div>
	  <textarea> world! </textarea>`;

    const topLevelTags = 'top-level tags (html, head, body)';
    const inlineSeparator = readFileSync(new URL('../fixtures/benchmark-correctness/inline-separator.html', import.meta.url), 'utf8').trimEnd();
    const noBreakSpace = readFileSync(new URL('../fixtures/benchmark-correctness/no-break-space.html', import.meta.url), 'utf8').trimEnd();
    const topLevelTagsHtml = ` <html>
                    <head>
                        <title> Test   Test  </title>
                        <script> </script>
                    </head>
                    <body>
                    </body>
                </html> `;

    for (const collapseType of ['all', 'aggressive', 'conservative'] as const) {
        context(`additional inline elements in ${collapseType} mode`, () => {
            const options: HtmlnanoOptions = { collapseWhitespace: collapseType };

            it('keeps a separator between adjacent output elements', () => {
                return init(inlineSeparator, inlineSeparator, options);
            });

            for (const tag of ['data', 'output', 'slot', 'x-word', 'EMU-XREF']) {
                it(`preserves separators inside and around <${tag}>`, () => {
                    const input = `<p>a<${tag}> b </${tag}>c</p><p>a <${tag}>b</${tag}> c</p>`;

                    return init(input, input, options);
                });
            }

            for (const element of ['<audio controls=""></audio>', '<canvas></canvas>', '<embed src="x">', '<iframe src="x"></iframe>', '<meter value="1"></meter>', '<picture><img src="x"></picture>', '<progress></progress>', '<video controls=""></video>']) {
                it(`preserves separators around ${element}`, () => {
                    const input = `<p>a ${element} b</p>`;

                    return init(input, input, options);
                });
            }

            it('carries separator boundaries through nested custom elements', () => {
                const input = '<p>a<x-outer><x-inner> b </x-inner></x-outer>c</p>';

                return init(input, input, options);
            });
        });

        context(`non-rendering elements in ${collapseType} mode`, () => {
            const options: HtmlnanoOptions = { collapseWhitespace: collapseType };

            for (const element of ['<script>run()</script>', '<STYLE>p { color: red }</STYLE>', '<template>  <b> hidden </b>  </template>', '<link href="x">']) {
                it(`keeps word separators across ${element}`, () => {
                    const input = `<p>a ${element}b</p><p>a${element} b</p>`;

                    return init(input, input, options);
                });
            }

            it('keeps one separator across adjacent hidden elements and comments', () => {
                const hidden = '<script>run()</script><!--c--><template>  x  </template>';
                const input = `<p>a ${hidden} b</p>`;
                const expected = collapseType === 'all' ? `<p>a${hidden} b</p>` : input;

                return init(input, expected, options);
            });

            it('keeps whitespace at inline edges across hidden siblings', () => {
                const input = '<p>a<script>run()</script><em> b </em><template>x</template>c</p>';

                return init(input, input, options);
            });

            it('still trims whitespace beside block elements across hidden siblings', () => {
                const input = '<div>  <script>run()</script>  <p>x</p>  <template>x</template>  </div>';
                const expected = collapseType === 'conservative'
                    ? '<div> <script>run()</script> <p>x</p> <template>x</template> </div>'
                    : '<div><script>run()</script><p>x</p><template>x</template></div>';

                return init(input, expected, options);
            });
        });

        context(`protected whitespace in ${collapseType} mode`, () => {
            const options: HtmlnanoOptions = { collapseWhitespace: collapseType };

            for (const tag of ['listing', 'LiStInG', 'plaintext', 'xmp', 'XMP']) {
                it(`preserves preformatted text inside <${tag}>`, () => {
                    const input = `<${tag}>  a\n  b  </${tag}>`;

                    return init(input, input, options);
                });
            }

            it('preserves preformatted descendants of listing', () => {
                const input = '<listing>  <code>  a\n  b  </code>  </listing>';

                return init(input, input, options);
            });

            it('recognizes character references in whitespace-preserving styles', () => {
                const input = '<span style="white&#45;space:&#112;re">  a\n  b  </span>';

                return init(input, input, options);
            });

            for (const element of ['<textarea>x </textarea>', '<span style="white-space:pre">x </span>', '<b><span style="white-space:pre">x </span></b>']) {
                it(`keeps the outside separator after ${element}`, () => {
                    const input = `<p>a${element} b</p><p>a${element} <i>b</i></p>`;

                    return init(input, input, options);
                });
            }
        });

        context(`case-insensitive names in ${collapseType} mode`, () => {
            const options: HtmlnanoOptions = { collapseWhitespace: collapseType };

            for (const tag of ['SCRIPT', 'StYlE', 'PRE', 'TeXtArEa', 'TEMPLATE']) {
                it(`preserves whitespace inside <${tag}>`, () => {
                    const input = `<${tag}>  a\n  b  </${tag}>`;

                    return init(input, input, options);
                });
            }

            it('preserves script line breaks that affect automatic semicolon insertion', () => {
                const input = '<ScRiPt>function check() { return\n  dangerous(); }</ScRiPt>';

                return init(input, input, options);
            });

            it('preserves the subtree of an element with a mixed-case style attribute', () => {
                const input = '<DIV StYlE="white-space:pre">  a\n <SPAN>  b  </SPAN> </DIV>';

                return init(input, input, options);
            });

            it('uses the same whitespace boundaries for lowercase and uppercase inline tags', () => {
                const input = '<p>a<EM> b </EM>c <B>d </B><I> e</I></p>';
                const expected = collapseType === 'all'
                    ? '<p>a<EM> b </EM>c <B>d </B><I>e</I></p>'
                    : input;

                return init(input, expected, options);
            });
        });

        context(`non-ASCII whitespace in ${collapseType} mode`, () => {
            const options: HtmlnanoOptions = { collapseWhitespace: collapseType };

            it('keeps ASCII spaces on both sides of a no-break space', () => {
                return init(noBreakSpace, noBreakSpace, options);
            });

            it('preserves no-break spaces next to custom and inline elements (issue #465)', () => {
                const input = '<p>Let x be ?\u00a0<emu-xref><a href="#call">Call</a></emu-xref>(F).</p>'
                    + '<p>Press\u00a0<kbd>Ctrl</kbd>\u00a0+\u00a0<kbd>C</kbd>.</p>'
                    + '<p>10\u00a0km</p>';

                return init(input, input, options);
            });

            for (const char of ['\u00a0', '\u2003', '\u202f', '\u2028', '\u2029', '\ufeff', '\u000b']) {
                const codePoint = char.charCodeAt(0).toString(16).padStart(4, '0');

                it(`preserves U+${codePoint} at text edges and in standalone text nodes`, () => {
                    const input = `${char}<p>${char}word${char}</p>${char}<p>${char}</p>${char}`;

                    return init(input, input, options);
                });

                it(`keeps ASCII spaces beside U+${codePoint} across inline boundaries`, () => {
                    const input = `<p>x${char}<em> y</em></p>`
                        + `<p><b><span>x${char}</span></b><i> y</i></p>`
                        + `<p><em>x </em>${char}y</p>`
                        + `<p>x <em>${char}y</em></p>`;

                    return init(input, input, options);
                });
            }

            it('still collapses and trims ASCII whitespace around non-ASCII content', () => {
                const input = '\t\n\f\r \u00a0 \t\n\f\r <p>\t\n\f\r \u00a0x\u00a0 \t\n\f\r </p>\t\n\f\r \u00a0 \t\n\f\r ';
                const expected = collapseType === 'conservative'
                    ? '\u00a0<p> \u00a0x\u00a0 </p>\u00a0'
                    : '\u00a0<p>\u00a0x\u00a0</p>\u00a0';

                return init(input, expected, options);
            });
        });
    }

    context('all', () => {
        const options: HtmlnanoOptions = {
            collapseWhitespace: maxPreset.collapseWhitespace
        };

        it('should collapse redundant whitespaces', () => {
            return init(
                html,
                '<div><p>Hello world</p><pre>   <code>	posthtml    htmlnano     </code>	</pre><code>posthtml htmlnano</code> <b>hello world!</b> <a>other link</a> Example</div>',
                options
            );
        });

        it('should not collapse whitespaces inside ' + inviolateTags, () => {
            return init(
                inviolateTagsHtml,
                '<script> alert() </script><style>.foo  {}</style><pre> hello <b> , </b> </pre>'
                + '<div><!--  hello   world  --></div><textarea> world! </textarea>',
                options
            );
        });

        it('should collapse whitespaces between ' + topLevelTags, () => {
            return init(
                topLevelTagsHtml,
                '<html><head><title>Test Test</title><script> </script></head><body></body></html>',
                options
            );
        });

        it('should collapse whitespaces inside text node', () => {
            return init(
                spaceInsideTextNodeHtml,
                '<div><span>lorem <span>iorem</span></span></div><div>lorem <span>opren</span></div>',
                options
            );
        });

        it('keeps the space between text and an inline element', () => {
            return init(
                '<p>landed at\n  <a href="#">Nadzab</a>\n  as part of the <a href="#">New Guinea campaign</a>\n  against Japan</p>',
                '<p>landed at <a href="#">Nadzab</a> as part of the <a href="#">New Guinea campaign</a> against Japan</p>',
                options
            );
        });

        it('keeps a single space between two inline elements', () => {
            return init(
                '<i>hello</i>\n<i>world</i><span>!</span>  <img src="x">  <b>?</b>',
                '<i>hello</i> <i>world</i><span>!</span> <img src="x"> <b>?</b>',
                options
            );
        });

        it('keeps the space at the edge of a nested inline element', () => {
            return init(
                '<p>text<em><i> x</i></em> <em>y </em>z</p>',
                '<p>text<em><i> x</i></em> <em>y </em>z</p>',
                options
            );
        });

        it('keeps the space across a comment', () => {
            return init(
                '<p>x <!--c--> y</p>',
                '<p>x<!--c--> y</p>',
                options
            );
        });

        it('trims inline content whose neighbours do not need a space', () => {
            return init(
                '<div>  <span> a </span>  </div><p><span>b </span><span>c</span></p>',
                '<div><span>a</span></div><p><span>b </span><span>c</span></p>',
                options
            );
        });

        it('should preserve whitespace inside template content', () => {
            return init(
                '<template>  <div> a   b </div> </template>',
                '<template>  <div> a   b </div> </template>',
                options
            );
        });

        it('renders the documentation example correctly', () => {
            return init(
                documentationHtml,
                '<div>hello world! <a href="#">answer</a><style>div  { color: red; }  </style><main></main></div>',
                options
            );
        });

        it('drops the second of two spaces at an inline boundary', () => {
            return init(
                '<div><b>a </b><i> b</i></div>',
                '<div><b>a </b><i>b</i></div>',
                options
            );
        });

        it('keeps the space when the previous inline element does not end with one', () => {
            return init(
                '<div><b>a</b><i> b</i></div>',
                '<div><b>a</b><i> b</i></div>',
                options
            );
        });

        it('looks through nesting for the trailing space of the previous element', () => {
            return init(
                '<div><b><span>a </span></b><i> b</i></div>',
                '<div><b><span>a </span></b><i>b</i></div>',
                options
            );
        });

        it('keeps the space after an element whose trailing space is its own text', () => {
            return init(
                '<div><textarea>a </textarea><i> b</i></div>',
                '<div><textarea>a </textarea><i> b</i></div>',
                options
            );
        });

        it('preserves whitespace inside white-space:pre elements byte-for-byte', () => {
            return init(
                '<div style="white-space:pre">  a\n  b  </div>',
                '<div style="white-space:pre">  a\n  b  </div>',
                options
            );
        });

        it('preserves whitespace inside descendants of white-space:pre elements', () => {
            return init(
                '<div style="white-space:pre">  a  <span>  b  </span>  c  </div>',
                '<div style="white-space:pre">  a  <span>  b  </span>  c  </div>',
                options
            );
        });

        it('preserves whitespace for pre-wrap / pre-line / break-spaces variants', () => {
            return init(
                '<div style="white-space: pre-wrap">  a  b  </div>'
                + '<div style="white-space: pre-line">  a  b  </div>'
                + '<div style="white-space: break-spaces">  a  b  </div>',
                '<div style="white-space: pre-wrap">  a  b  </div>'
                + '<div style="white-space: pre-line">  a  b  </div>'
                + '<div style="white-space: break-spaces">  a  b  </div>',
                options
            );
        });

        it('matches uppercase property/value and extra spaces in the style', () => {
            return init(
                '<div style="color: red ; WHITE-SPACE :   PRE">  a  b  </div>',
                '<div style="color: red ; WHITE-SPACE :   PRE">  a  b  </div>',
                options
            );
        });

        it('does not treat white-space-collapse as whitespace preserving', () => {
            return init(
                '<div style="white-space-collapse: collapse">  a  b  </div>',
                '<div style="white-space-collapse: collapse">a b</div>',
                options
            );
        });

        it('still collapses whitespace in plain divs', () => {
            return init(
                '<div>  a  b  </div>',
                '<div>a b</div>',
                options
            );
        });
    });

    context('aggressive', () => {
        const options: HtmlnanoOptions = {
            collapseWhitespace: 'aggressive'
        };

        it('should collapse redundant whitespaces and eliminate indentation (tabs, newlines, etc)', () => {
            return init(
                html,
                '<div><p>Hello world</p><pre>   <code>	posthtml    htmlnano     </code>	</pre><code> posthtml htmlnano </code> <b>hello world! </b><a>other link </a>Example</div>',
                options
            );
        });

        it('should not collapse whitespaces inside ' + inviolateTags, () => {
            return init(
                inviolateTagsHtml,
                '<script> alert() </script><style>.foo  {}</style><pre> hello <b> , </b> </pre>'
                + '<div><!--  hello   world  --></div><textarea> world! </textarea>',
                options
            );
        });

        it('should collapse whitespaces between ' + topLevelTags, () => {
            return init(
                topLevelTagsHtml,
                '<html><head><title>Test Test</title><script> </script></head><body></body></html>',
                options
            );
        });

        it('should collapse whitespaces inside text node', () => {
            return init(
                spaceInsideTextNodeHtml,
                '<div><span> lorem <span>iorem </span> </span></div><div>lorem <span>opren </span></div>',
                options
            );
        });

        // https://github.com/maltsev/htmlnano/issues/145
        it('issue #145', () => {
            return init(
                'before <a href="#link"> <i>after</i> </a> end',
                'before <a href="#link"><i>after</i> </a>end',
                options
            );
        });

        it('handle whitespace along with comment', () => {
            return init(
                '<div>before<!-- --> <!-- --><a href="#link"></a>  <!-- -->  <!-- --> after</div>',
                '<div>before<!-- --> <!-- --><a href="#link"></a> <!-- --> <!-- --> after</div>',
                options
            );
        });

        it('trims leading whitespace inside inline elements when prior text ends with space', () => {
            return init(
                '<div>before  <span>  text</span></div>',
                '<div>before <span>text</span></div>',
                options
            );
        });

        it('preserves leading and trailing spaces inside code', () => {
            return init(
                '<div><code> foo </code><span>bar</span></div>',
                '<div><code> foo </code><span>bar</span></div>',
                options
            );
        });

        it('drops whitespace-only text nodes between comments and block tags', () => {
            return init(
                '<div>foo<!--c-->   <p>bar</p></div>',
                '<div>foo<!--c--><p>bar</p></div>',
                options
            );
        });

        it('renders the documentation example correctly', () => {
            return init(
                documentationHtml,
                '<div>hello world! <a href="#">answer</a><style>div  { color: red; }  </style><main></main></div>',
                options
            );
        });

        it('preserves whitespace inside white-space:pre elements and their subtree', () => {
            return init(
                '<div style="white-space:pre">  a  <span>  b  </span>\n  c  </div>',
                '<div style="white-space:pre">  a  <span>  b  </span>\n  c  </div>',
                options
            );
        });
    });

    context('invalid option', () => {
        const options: HtmlnanoOptions = {
            collapseWhitespace: 'unknown' as HtmlnanoOptions['collapseWhitespace']
        };

        it('should fall back to conservative behavior', () => {
            return init(
                '<div>  foo  </div>',
                '<div> foo </div>',
                options
            );
        });
    });

    context('conservative (default)', () => {
        const options: HtmlnanoOptions = {
            collapseWhitespace: safePreset.collapseWhitespace
        };

        it('keeps separators between inline siblings at the root of a fragment', () => {
            return init(
                '  Hello   <b>wide</b>   <i>open</i>   world  ',
                'Hello <b>wide</b> <i>open</i> world',
                options
            );
        });

        it('keeps root separators across comments and non-rendering elements', () => {
            const input = 'Hello <!--c--><script>run()</script><b>world</b>';
            return init(input, input, options);
        });

        it('should collapse to 1 space', () => {
            return init(
                html,
                '<div> <p> Hello world </p> <pre>   <code>	posthtml    htmlnano     </code>	</pre> <code> posthtml htmlnano </code> <b> hello world! </b> <a>other link </a> Example </div>',
                options
            );
        });

        it('should collapse whitespaces between ' + topLevelTags, () => {
            return init(
                topLevelTagsHtml,
                '<html><head><title> Test Test </title><script> </script></head><body> </body></html>',
                options
            );
        });

        it('should not collapse whitespaces inside ' + inviolateTags, () => {
            return init(
                inviolateTagsHtml,
                '<script> alert() </script><style>.foo  {}</style><pre> hello <b> , </b> </pre>'
                + '<div> <!--  hello   world  --> </div><textarea> world! </textarea>',
                options
            );
        });

        it('should collapse whitespaces inside text node', () => {
            return init(
                spaceInsideTextNodeHtml,
                '<div> <span> lorem <span> iorem </span> </span> </div><div> lorem <span> opren </span> </div>',
                options
            );
        });

        it('renders the documentation example correctly', () => {
            return init(
                documentationHtml,
                '<div> hello world! <a href="#">answer</a> <style>div  { color: red; }  </style> <main></main> </div>',
                options
            );
        });

        it('preserves whitespace inside white-space:pre elements', () => {
            return init(
                '<div style="white-space:pre">  a\n  b  </div>',
                '<div style="white-space:pre">  a\n  b  </div>',
                options
            );
        });

        it('does not treat white-space-collapse as whitespace preserving', () => {
            return init(
                '<div style="white-space-collapse: collapse">  a  b  </div>',
                '<div style="white-space-collapse: collapse"> a b </div>',
                options
            );
        });
    });
});
