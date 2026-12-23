import type { HtmlnanoModule, HtmlnanoOptions, HtmlTree, ProcessingContext } from '../types';

// In HTML, the first `>` ends a doctype even inside a quoted identifier.
// Match the whole node so trailing content is never discarded.
// Completing an unfinished declaration could activate following markup.
const rDoctype = /^<!doctype[ \t\n\f\r][^>]*>$/i;
const rHtml5Doctype = /^<!doctype[ \t\n\f\r]+html[ \t\n\f\r]*>$/i;
const shortDoctype = '<!doctype html>';

/**
 * Normalize doctypes to the short HTML5 form `<!doctype html>`.
 *
 * The `html5` mode only canonicalizes doctypes that are already the short
 * HTML5 form. The boolean mode also rewrites legacy doctypes for backward
 * compatibility.
 */
function normalizeDoctype(
    tree: HtmlTree,
    _context: ProcessingContext,
    moduleOptions: NonNullable<HtmlnanoOptions['normalizeDoctype']>
): HtmlTree {
    const doctypePattern = moduleOptions === 'html5' ? rHtml5Doctype : rDoctype;

    for (const node of tree) {
        if (node.type === 'doctype' && doctypePattern.test(node.value)) {
            node.value = shortDoctype;
        }
    }

    return tree;
}

export const normalizeDoctypeModule: HtmlnanoModule<NonNullable<HtmlnanoOptions['normalizeDoctype']>> = {
    onTree: normalizeDoctype
};
