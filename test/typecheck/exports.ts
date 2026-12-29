import { minify, minifyTree, parse, presets, render } from 'htmlnano';
import type { HtmlnanoOptions, HtmlTree } from 'htmlnano';
import type * as commonjs from '../../dist/index.js';

const options: HtmlnanoOptions = { preset: presets.max, minifyJs: false, processOptions: { quoteStyle: 1 } };
export const output: Promise<string> = minify('<p>Hi</p>', options);
export const tree: Promise<HtmlTree> = minifyTree(parse(''), { preset: {}, custom: nodes => nodes });
export const fromPackage: typeof commonjs.minify = minify;
export const renderFromPackage: typeof commonjs.render = render;

// @ts-expect-error Only minifyTree accepts arrays.
void minify([]);
// @ts-expect-error Only minify accepts strings.
void minifyTree('');
// @ts-expect-error The package has no callable default export.
export { default } from 'htmlnano';
