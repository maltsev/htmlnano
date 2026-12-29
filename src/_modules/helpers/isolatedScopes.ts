import { attributeName } from '../../names.js';
import { getTagName } from '../../helpers.js';
import type { HtmlNode } from '../../types.js';

// <noscript> content applies only when scripting is disabled, and <template>
// content is inert until it's cloned into the document. Both therefore form a
// scope of their own: <style>/<script> inside them must never be merged with
// the ones outside (in either direction), because that changes whether — and
// when — they apply.
const isolatedScopeTags = new Set(['noscript', 'template']);

export function isIsolatedScope(node: HtmlNode) {
    return isolatedScopeTags.has(getTagName(node));
}

export function isDeclarativeShadowTemplate(node: HtmlNode) {
    return node.type === 'element' && getTagName(node) === 'template'
        && Object.keys(node.attrs).some(name => attributeName(node, name) === 'shadowrootmode');
}
