import { attributeKey } from '../names.js';
import { walkElements } from '../tree.js';
import { getTagName } from '../helpers';
import type { HtmlAttributes, HtmlnanoModule } from '../types';
import { decodeHTMLAttribute } from 'entities';

type AttrValue = HtmlAttributes[string];

// The only xmlns value that is meaningless (and thus removable) on <html> in an HTML document.
const XHTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';

function decodeValue(value: AttrValue, alreadyDecoded: boolean): string | null {
    if (typeof value !== 'string') return null;
    return alreadyDecoded ? value : decodeHTMLAttribute(value);
}

function normalizeLanguage(value: AttrValue, alreadyDecoded: boolean): string | null {
    // Language values use ASCII case folding, without whitespace trimming.
    return decodeValue(value, alreadyDecoded)?.replace(/[A-Z]/g, char => char.toLowerCase()) ?? null;
}

/** Removes XHTML/XML leftovers that are meaningless in HTML documents */
export const removeXmlLeftoversModule: HtmlnanoModule = (_settings, { parserOptions }) => ({
    run(tree) {
        // XML namespace declarations and xml:lang remain significant in XML mode.
        if (parserOptions.xmlMode) return;

        const alreadyDecoded = parserOptions.decodeEntities === true;
        walkElements(tree, (node) => {
            const { attrs } = node;
            const xmlns = attributeKey(node, 'xmlns');
            if (getTagName(node) === 'html' && decodeValue(attrs[xmlns], alreadyDecoded) === XHTML_NAMESPACE) {
                delete attrs[xmlns];
            }

            const xmlLang = attributeKey(node, 'xml:lang');
            const value = normalizeLanguage(attrs[xmlLang], alreadyDecoded);
            if (value !== null && value === normalizeLanguage(attrs[attributeKey(node, 'lang')], alreadyDecoded)) {
                delete attrs[xmlLang];
            }
        });
    }
});
