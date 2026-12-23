// Specification: https://html.spec.whatwg.org/multipage/syntax.html#attributes-2
// See also: https://github.com/maltsev/htmlnano/issues/6#issuecomment-707105334

import { transformStringAttributes } from '../helpers.js';
import type { HtmlnanoModule } from '../types.js';
import { escapeAttributeQuotes } from './helpers/attributeQuoting.js';

type RemoveAttributeQuotesOptions = {
    force?: boolean;
};

/** Remove optional HTML quotes and escape delimiters in required quoted values. */
export const removeAttributeQuotesModule: HtmlnanoModule<RemoveAttributeQuotesOptions> = {
    onTree: function removeAttributeQuotes(tree, _options, moduleOptions) {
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
        transformStringAttributes(tree, value => escapeAttributeQuotes(value, quoting));

        return tree;
    }
};
