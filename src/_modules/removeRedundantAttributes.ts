import { trimAsciiWhitespace } from './helpers/trimAsciiWhitespace.js';
import { getTagName, attributeKey, lookupAttributes } from '../names.js';
import { hasOwn } from '../helpers.js';
import { walkElements } from '../tree.js';
import type { HtmlAttributes, HtmlnanoModule } from '../types.js';

type AttrValue = HtmlAttributes[string];

function normalizeAttrValue(value: AttrValue, trimWhitespace = false): string | null {
    if (typeof value !== 'string') return null;

    const normalized = trimWhitespace ? trimAsciiWhitespace(value) : value;
    return normalized.replace(/[A-Z]/g, char => char.toLowerCase());
};

function getNormalizedAttrValue(attrs: HtmlAttributes, name: string, trimWhitespace = false): string | null {
    return hasOwn(attrs, name) ? normalizeAttrValue(attrs[name], trimWhitespace) : null;
}

// https://developer.mozilla.org/en-US/docs/Web/HTTP/Basics_of_HTTP/MIME_types#JavaScript_types
export const redundantScriptTypes = new Set([
    'application/javascript',
    'application/ecmascript',
    'application/x-ecmascript',
    'application/x-javascript',
    'text/javascript',
    'text/ecmascript',
    'text/javascript1.0',
    'text/javascript1.1',
    'text/javascript1.2',
    'text/javascript1.3',
    'text/javascript1.4',
    'text/javascript1.5',
    'text/jscript',
    'text/livescript',
    'text/x-ecmascript',
    'text/x-javascript'
]);

// https://html.spec.whatwg.org/multipage/common-microsyntaxes.html#missing-value-default
const missingValueDefaultAttributes: Record<string, Record<string, string | ((attrs: HtmlAttributes) => boolean)>> = {
    html: {
        /**
         * The missing value default of "dir" is the undefined state, whose directionality
         * is inherited from the parent element — and "ltr" for an element without a parent.
         * https://html.spec.whatwg.org/multipage/dom.html#the-directionality
         *
         * So dropping dir="ltr" is only safe on the root element, which is what <html> is.
         */
        dir: 'ltr'
    },

    form: {
        method: 'get'
    },

    input: {
        type: 'text'
    },

    script: {
        language: 'javascript',
        // https://html.spec.whatwg.org/#fetch-priority-attributes
        fetchpriority: 'auto',
        type: (attrs) => {
            const typeValue = getNormalizedAttrValue(attrs, 'type', true);
            const languageValue = getNormalizedAttrValue(attrs, 'language');
            // Without type, a nonempty language selects "text/" + language,
            // without whitespace trimming. Keep type if that would disable JS.
            const hasJavaScriptFallback = !hasOwn(attrs, 'language') || languageValue === ''
                || (languageValue !== null && redundantScriptTypes.has(`text/${languageValue}`));
            return typeValue !== null && redundantScriptTypes.has(typeValue) && hasJavaScriptFallback;
        },
        // Remove attribute if the function returns true
        charset: (attrs) => {
            // The charset attribute only really makes sense on “external” SCRIPT elements:
            // http://perfectionkills.com/optimizing-html/#8_script_charset
            return !hasOwn(attrs, 'src');
        }
    },

    style: {
        media: attrs => getNormalizedAttrValue(attrs, 'media', true) === 'all',
        type: 'text/css'
    },

    link: {
        media: attrs => getNormalizedAttrValue(attrs, 'media', true) === 'all',
        // https://html.spec.whatwg.org/#fetch-priority-attributes
        fetchpriority: 'auto',
        type: (attrs) => {
            // https://html.spec.whatwg.org/multipage/links.html#link-type-stylesheet
            const relValue = getNormalizedAttrValue(attrs, 'rel');
            const typeValue = getNormalizedAttrValue(attrs, 'type');

            if (!relValue || !typeValue) {
                return false;
            }

            const relTokens = relValue.split(/[\t\n\f\r ]+/).filter(Boolean);
            const isRelStyleSheet = relTokens.includes('stylesheet');
            const isTypeTextCSS = typeValue === 'text/css';

            // Other relationships (e.g. preload as=script) can also use type
            // to suppress a fetch, even when stylesheet is present.
            return isRelStyleSheet && isTypeTextCSS
                && relTokens.every(token => token === 'stylesheet' || token === 'alternate');
        }
    },

    // See: https://html.spec.whatwg.org/#lazy-loading-attributes
    img: {
        loading: 'eager',
        // https://html.spec.whatwg.org/multipage/embedded-content.html#dom-img-decoding
        decoding: 'auto',
        // https://html.spec.whatwg.org/#fetch-priority-attributes
        fetchpriority: 'auto'
    },
    iframe: {
        loading: 'eager'
    },

    // https://html.spec.whatwg.org/multipage/media.html#htmltrackelement
    track: {
        kind: 'subtitles'
    },

    textarea: {
        // https://html.spec.whatwg.org/multipage/form-elements.html#dom-textarea-wrap
        wrap: 'soft'
    },

    area: {
        // https://html.spec.whatwg.org/multipage/image-maps.html#attr-area-shape
        shape: 'rect'
    }
};

const tagsHaveMissingValueDefaultAttributes = new Set(Object.keys(missingValueDefaultAttributes));

/** Removes redundant attributes */
export const removeRedundantAttributesModule: HtmlnanoModule = () => ({
    run(tree) {
        walkElements(tree, (node, parent) => {
            // The missing type defaults to Auto, which is a submit button only
            // outside select and when neither command attribute is present.
            // https://html.spec.whatwg.org/multipage/form-elements.html#attr-button-type
            if (getTagName(node) !== 'button' || getTagName(parent) === 'select') return;
            const attrs = lookupAttributes(node);
            if (!hasOwn(attrs, 'command') && !hasOwn(attrs, 'commandfor') && getNormalizedAttrValue(attrs, 'type') === 'submit') {
                delete node.attrs[attributeKey(node, 'type')];
            }
        });
    },
    visit(node) {
        const tag = getTagName(node);

        if (!tagsHaveMissingValueDefaultAttributes.has(tag)) return;

        const attrs = lookupAttributes(node);
        for (const [name, rule] of Object.entries(missingValueDefaultAttributes[tag])) {
            if (!hasOwn(attrs, name)) continue;
            const redundant = typeof rule === 'function' ? rule(attrs) : normalizeAttrValue(attrs[name]) === rule;
            if (redundant) delete node.attrs[attributeKey(node, name)];
        }
    }
});
