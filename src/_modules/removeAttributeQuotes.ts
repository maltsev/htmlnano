// Specification: https://html.spec.whatwg.org/multipage/syntax.html#attributes-2
// See also: https://github.com/maltsev/htmlnano/issues/6#issuecomment-707105334

import type { HtmlnanoModule } from '../types.js';

type RemoveAttributeQuotesOptions = {
    force?: boolean;
};

/** Let the renderer omit optional HTML quotes. */
export const removeAttributeQuotesModule: HtmlnanoModule<RemoveAttributeQuotesOptions | boolean> = (moduleOptions, { parserOptions, renderOptions }) => ({
    run() {
        // XML requires quoted values, including empty ones. `force` only
        // overrides HTML rendering preferences, not the document syntax.
        if (parserOptions.xmlMode) return;

        if (moduleOptions && typeof moduleOptions === 'object' && moduleOptions.force) {
            renderOptions.quoteAllAttributes = false;
        } else {
            renderOptions.quoteAllAttributes ??= false;
        }
    }
});
