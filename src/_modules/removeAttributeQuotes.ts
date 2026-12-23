// Specification: https://html.spec.whatwg.org/multipage/syntax.html#attributes-2
// See also: https://github.com/posthtml/posthtml-render/pull/30
// See also: https://github.com/maltsev/htmlnano/issues/6#issuecomment-707105334

import type { HtmlnanoModule } from '../types';
import { escapeAttributeQuotes } from './helpers/attributeQuoting.js';

type RemoveAttributeQuotesOptions = {
    force?: boolean;
};

/** Remove optional HTML quotes and escape delimiters in required quoted values. */
const mod: HtmlnanoModule<RemoveAttributeQuotesOptions> = {
    default: function removeAttributeQuotes(tree, _options, moduleOptions) {
        // XML requires quoted values, including empty ones. `force` only
        // overrides HTML rendering preferences, not the document syntax.
        if (tree.options?.xmlMode) return tree;

        tree.options ??= {};

        if (moduleOptions && typeof moduleOptions === 'object' && moduleOptions.force) {
            tree.options.quoteAllAttributes = false;
        } else {
            tree.options.quoteAllAttributes ??= false;
        }

        const quoting = tree.options;
        tree.walk((node) => {
            if (typeof node === 'string' || !node.attrs) return node;

            for (const [name, value] of Object.entries(node.attrs)) {
                if (typeof value !== 'string') continue;
                node.attrs[name] = escapeAttributeQuotes(value, quoting);
            }
            return node;
        });

        return tree;
    }
};

export default mod;
