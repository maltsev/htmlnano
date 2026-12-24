import type { ModuleSettings } from './index.js';
import type { HtmlnanoModule, HtmlTree } from '../types.js';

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
    moduleOptions: ModuleSettings<'normalizeDoctype'>
): void {
    const doctypePattern = moduleOptions === 'html5' ? rHtml5Doctype : rDoctype;

    for (const node of tree) {
        if (node.type === 'doctype' && doctypePattern.test(node.value)) {
            node.value = shortDoctype;
        }
    }
}

export const normalizeDoctypeModule: HtmlnanoModule<ModuleSettings<'normalizeDoctype'>> = moduleOptions => ({
    run(tree) {
        return normalizeDoctype(tree, moduleOptions);
    }
});
