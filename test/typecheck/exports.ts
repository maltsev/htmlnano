import { createMinifier, presets, process as processHtml } from 'htmlnano';
import type { HtmlTree } from 'htmlnano';
import type * as commonjs from '../../dist/index.js';

export const minify: (tree: HtmlTree) => Promise<HtmlTree> = createMinifier({}, presets.safe);
export const processFromPackage: typeof commonjs.process = processHtml;

// @ts-expect-error The package has no callable default export.
export { default } from 'htmlnano';
