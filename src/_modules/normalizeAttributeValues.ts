import { decodeHTMLAttribute } from 'entities';
import type { HtmlnanoModule } from '../types';

const caseInsensitiveAttributes: Record<string, null | string[]> = {
    autocomplete: ['form'],
    charset: ['meta', 'script'],
    contenteditable: null,
    crossorigin: ['audio', 'img', 'link', 'script', 'video'],
    dir: null,
    draggable: null,
    dropzone: null,
    fetchpriority: ['img', 'link', 'script'],
    formmethod: ['button', 'input'],
    inputmode: ['input', 'textarea'],
    kind: ['track'],
    method: ['form'],
    preload: ['audio', 'video'],
    referrerpolicy: ['a', 'area', 'iframe', 'img', 'link', 'script'],
    sandbox: ['iframe'],
    spellcheck: null,
    scope: ['th'],
    shape: ['area'],
    sizes: ['link'],
    step: ['input'],
    translate: null,
    type: [
        'a',
        'link',
        'button',
        'embed',
        'object',
        'script',
        'source',
        'style',
        'input',
        'menu',
        'menuitem'
    ],
    wrap: ['textarea']
};

// https://html.spec.whatwg.org/#invalid-value-default
const invalidValueDefault: Record<string, { tag: null | string[]; default: string; valid: string[] }> = {
    crossorigin: {
        tag: ['audio', 'img', 'link', 'script', 'video'],
        default: 'anonymous',
        valid: ['', 'anonymous', 'use-credentials']
    },
    // https://html.spec.whatwg.org/#referrer-policy-attributes
    // The attribute's invalid value default and missing value default are both the empty string state.
    referrerpolicy: {
        tag: ['a', 'area', 'iframe', 'img', 'link', 'script'],
        default: '',
        valid: ['', 'origin', 'no-referrer', 'no-referrer-when-downgrade', 'same-origin', 'origin-when-cross-origin', 'strict-origin', 'strict-origin-when-cross-origin', 'unsafe-url']
    },
    // https://html.spec.whatwg.org/#lazy-loading-attributes
    loading: {
        tag: ['img', 'iframe'],
        default: 'eager',
        valid: ['lazy', 'eager']
    },
    // https://html.spec.whatwg.org/#the-img-element
    // https://html.spec.whatwg.org/#image-decoding-hint
    decoding: {
        tag: ['img'],
        default: 'auto',
        valid: ['auto', 'sync', 'async']
    },
    // https://html.spec.whatwg.org/#the-track-element
    kind: {
        tag: ['track'],
        default: 'metadata',
        valid: ['subtitles', 'captions', 'descriptions', 'chapters', 'metadata']
    },
    type: {
        tag: ['button'],
        // The Auto state also supports command buttons and buttons inside select.
        default: '',
        valid: ['', 'submit', 'reset', 'button']
    },
    wrap: {
        tag: ['textarea'],
        default: 'soft',
        valid: ['soft', 'hard']
    },
    // https://html.spec.whatwg.org/#the-hidden-attribute
    hidden: {
        tag: null,
        default: 'hidden',
        valid: ['hidden', 'until-found']
    },
    // https://html.spec.whatwg.org/#lazy-loading-attributes
    // https://html.spec.whatwg.org/#fetch-priority-attributes
    fetchpriority: {
        tag: ['img', 'link', 'script'],
        default: 'auto',
        valid: ['high', 'low', 'auto']
    },
    // https://html.spec.whatwg.org/#autocapitalization
    autocapitalize: {
        tag: null,
        default: 'sentences',
        // Empty values inherit the form's hint rather than selecting Sentences.
        valid: ['', 'none', 'off', 'on', 'sentences', 'words', 'characters']
    },
    // https://html.spec.whatwg.org/#the-marquee-element
    behavior: {
        tag: ['marquee'],
        default: 'scroll',
        valid: ['scroll', 'slide', 'alternate']
    },
    direction: {
        tag: ['marquee'],
        default: 'left',
        valid: ['left', 'right', 'up', 'down']
    }
};

function asciiLowercase(value: string): string {
    return value.replace(/[A-Z]/g, char => char.toLowerCase());
}

function normalizeCase(attrName: string, attrValue: string, tagName?: string): string {
    // Character reference names and MIME parameter values can be case-sensitive.
    if (attrValue.includes('&') || (attrName === 'type' && attrValue.includes(';'))) {
        return attrValue;
    }

    let value = asciiLowercase(attrValue);
    if (['charset', 'dropzone', 'sandbox', 'sizes'].includes(attrName) || (attrName === 'type' && tagName === 'script')) {
        const trimmed = value.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, '');
        // A whitespace-only script type is a data block; an empty type executes JS.
        if (attrName !== 'type' || trimmed !== '') {
            value = trimmed;
        }
    }

    return value;
}

export const normalizeAttributeValuesModule: HtmlnanoModule = {
    onAttrs() {
        return (attrs, node) => {
            const newAttrs = attrs;

            Object.entries(attrs).forEach(([attrName, attrValue]) => {
                let newAttrValue = attrValue;
                const hasCaseInsensitive = Object.hasOwnProperty.call(caseInsensitiveAttributes, attrName)
                    && (
                        caseInsensitiveAttributes[attrName] === null
                        || (node.tag && caseInsensitiveAttributes[attrName].includes(node.tag))
                    );
                const hasInvalidValueDefault = Object.hasOwnProperty.call(invalidValueDefault, attrName);
                const invalidMeta = hasInvalidValueDefault ? invalidValueDefault[attrName] : undefined;
                const appliesInvalidValueDefault = Boolean(
                    invalidMeta
                    && (invalidMeta.tag === null || (node && node.tag && invalidMeta.tag.includes(node.tag)))
                );

                if (appliesInvalidValueDefault && invalidMeta) {
                    // Enumerated keywords match the decoded value exactly, with
                    // ASCII case folding. Whitespace must not make invalid values valid.
                    const value = asciiLowercase(typeof attrValue === 'string' ? decodeHTMLAttribute(attrValue) : '');
                    newAttrValue = invalidMeta.valid.includes(value) ? value : invalidMeta.default;
                } else if (typeof attrValue === 'string' && hasCaseInsensitive) {
                    newAttrValue = normalizeCase(attrName, attrValue, node.tag || undefined);
                }

                newAttrs[attrName] = newAttrValue;
            });

            return newAttrs;
        };
    }
};
