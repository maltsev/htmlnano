import { literalContent } from '../textElements.js';
import type { ModuleSettings } from './index.js';
import { decodeAttribute } from '../entities.js';
import type { RenderOptions } from '../render.js';
import { renderAttribute } from '../render.js';
import { Buffer } from 'node:buffer';
import { decodeHTML, decodeHTMLStrict } from 'entities';
import { getTagName } from '../helpers.js';
import type { HtmlElement, HtmlnanoModule, HtmlNode, ProcessingContext } from '../types.js';

type MinifyCharacterReferencesOptions = ModuleSettings<'minifyCharacterReferences'>;

/**
 * Raw-text elements do not decode character references. Keep textarea content
 * conservatively too, even though browsers entity-decode its RCDATA content.
 * Noscript must work both with scripting enabled (raw text) and disabled.
 */
const rawTextElements = new Set([
    'script',
    'style',
    ...literalContent,
    'noscript',
    'plaintext',
    'textarea'
]);

/**
 * Conservative allowlist of common, safe named references mapped to their
 * literal characters. These are typographic/symbol references whose decoded
 * form is a printable, non-syntax character and is shorter than the reference.
 *
 * With `decodeAll` every named reference of the HTML standard is resolved on
 * top of this list — see resolveReference().
 */
const namedReferences: Record<string, string> = {
    // Syntactically significant characters. Whether they may actually be
    // emitted depends on the surrounding context — see decodeReferences().
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: '\'',
    // Whitespace / spacing
    nbsp: ' ',
    ensp: ' ',
    emsp: ' ',
    thinsp: ' ',
    // Dashes
    ndash: '–',
    mdash: '—',
    // Quotes / punctuation
    lsquo: '‘',
    rsquo: '’',
    sbquo: '‚',
    ldquo: '“',
    rdquo: '”',
    bdquo: '„',
    lsaquo: '‹',
    rsaquo: '›',
    laquo: '«',
    raquo: '»',
    hellip: '…',
    middot: '·',
    bull: '•',
    dagger: '†',
    Dagger: '‡',
    prime: '′',
    Prime: '″',
    // Symbols
    copy: '©',
    reg: '®',
    trade: '™',
    deg: '°',
    plusmn: '±',
    times: '×',
    divide: '÷',
    frac12: '½',
    frac14: '¼',
    frac34: '¾',
    sup1: '¹',
    sup2: '²',
    sup3: '³',
    micro: 'µ',
    para: '¶',
    sect: '§',
    curren: '¤',
    cent: '¢',
    pound: '£',
    yen: '¥',
    euro: '€',
    // Arrows
    larr: '←',
    uarr: '↑',
    rarr: '→',
    darr: '↓',
    harr: '↔',
    // Math
    minus: '−',
    lowast: '∗',
    ne: '≠',
    le: '≤',
    ge: '≥',
    infin: '∞',
    sum: '∑',
    radic: '√',
    // Latin letters with diacritics (common ones)
    aacute: 'á',
    eacute: 'é',
    iacute: 'í',
    oacute: 'ó',
    uacute: 'ú',
    Aacute: 'Á',
    Eacute: 'É',
    Iacute: 'Í',
    Oacute: 'Ó',
    Uacute: 'Ú',
    agrave: 'à',
    egrave: 'è',
    ograve: 'ò',
    ntilde: 'ñ',
    Ntilde: 'Ñ',
    ccedil: 'ç',
    Ccedil: 'Ç',
    auml: 'ä',
    euml: 'ë',
    ouml: 'ö',
    uuml: 'ü',
    Auml: 'Ä',
    Ouml: 'Ö',
    Uuml: 'Ü',
    szlig: 'ß',
    // Greek (common)
    alpha: 'α',
    beta: 'β',
    gamma: 'γ',
    delta: 'δ',
    pi: 'π',
    sigma: 'σ',
    omega: 'ω',
    mu: 'μ'
};

// A single named, decimal, or hexadecimal character reference.
const referencePattern = /&(?:#[xX][0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g;

/**
 * Longest run of reference body characters that is still worth looking at when
 * checking for an ambiguous ampersand. The longest named reference is 31
 * characters, so anything beyond this is treated as "unknown" and blocks the
 * decoding instead of scanning the rest of a possibly huge text node.
 */
const ampersandLookaheadLimit = 64;

/** The parsed tree may contain elements where browsers see only raw text. */
function collectProtectedNodes(content: HtmlNode[]): WeakMap<HtmlElement, 'content' | 'all'> {
    const protectedNodes = new WeakMap<HtmlElement, 'content' | 'all'>();
    let inPlaintext = false;

    function visit(nodes: HtmlNode[], protectedContent: boolean): void {
        for (const node of nodes) {
            if (node.type !== 'element') continue;

            if (protectedContent || inPlaintext) protectedNodes.set(node, 'all');
            const tag = getTagName(node);
            // Plaintext consumes everything to EOF, including its closing tag.
            // A spelling inside another raw-text element is just literal text.
            if (!protectedContent && tag === 'plaintext') inPlaintext = true;

            if (node.children.length) {
                visit(
                    node.children,
                    protectedContent || inPlaintext || rawTextElements.has(tag)
                );
            }
            // Ancestors may also contain text siblings after plaintext's
            // apparent closing tag. Preserve their text, but not their attrs.
            if (inPlaintext && !protectedNodes.has(node)) protectedNodes.set(node, 'content');
        }
    }

    visit(content, false);
    return protectedNodes;
}

type DecodeContext = {
    decodeAll: boolean;
    inAttribute: boolean;
    keepNumericQuote?: boolean;
};

function isDecodableCodePoint(codePoint: number): boolean {
    // Reject out-of-range code points and surrogates.
    if (!Number.isFinite(codePoint) || codePoint <= 0 || codePoint > 0x10FFFF) {
        return false;
    }
    if (codePoint >= 0xD800 && codePoint <= 0xDFFF) {
        return false;
    }
    // Literal carriage returns are normalized to line feeds before parsing,
    // whereas a carriage return emitted by a reference keeps its value.
    if (codePoint === 0x0D) {
        return false;
    }
    // C0/C1 controls (except common whitespace) are unsafe to emit literally.
    if (codePoint < 0x20 && codePoint !== 0x09 && codePoint !== 0x0A && codePoint !== 0x0C) {
        return false;
    }
    if (codePoint >= 0x7F && codePoint <= 0x9F) {
        return false;
    }
    return true;
}

function isDecodableText(text: string): boolean {
    for (const character of text) {
        if (!isDecodableCodePoint(character.codePointAt(0)!)) {
            return false;
        }
    }
    return true;
}

/** Decodes the string the way a browser would decode it in the given context. */
function decodeLikeParser(text: string, inAttribute: boolean): string {
    // Input-stream normalization happens before character reference decoding.
    // A newly decoded LF must not combine with a preceding literal CR.
    return inAttribute ? decodeAttribute(text) : decodeHTML(text.replace(/\r\n?/g, '\n'));
}

function resolveReference(reference: string, decodeAll: boolean): string | null {
    // reference includes the leading "&" and trailing ";"
    const body = reference.slice(1, -1);

    if (body[0] === '#') {
        const isHex = body[1] === 'x' || body[1] === 'X';
        const digits = isHex ? body.slice(2) : body.slice(1);
        const codePoint = parseInt(digits, isHex ? 16 : 10);
        if (!isDecodableCodePoint(codePoint)) {
            return null;
        }
        return String.fromCodePoint(codePoint);
    }

    if (Object.prototype.hasOwnProperty.call(namedReferences, body)) {
        return namedReferences[body];
    }

    if (!decodeAll) {
        return null;
    }

    const decoded = decodeHTMLStrict(reference);
    if (decoded === reference || !isDecodableText(decoded)) {
        return null;
    }
    return decoded;
}

function isReferenceBodyCharacter(character: string): boolean {
    return (character >= '0' && character <= '9')
        || (character >= 'a' && character <= 'z')
        || (character >= 'A' && character <= 'Z')
        || character === '#';
}

/**
 * A bare "&" is only allowed when it is not an *ambiguous ampersand*, i.e.
 * when the characters that follow it cannot turn it into a character
 * reference. Named references without a trailing semicolon are still decoded
 * by browsers ("&copy" is "©"), so the whole run of reference body characters
 * is handed to the reference decoder instead of merely looking for a ";".
 *
 * https://html.spec.whatwg.org/multipage/syntax.html#syntax-ambiguous-ampersand
 */
function isUnambiguousAmpersand(text: string, index: number, inAttribute: boolean): boolean {
    // Even without digits, "&#" starts numeric-reference parsing and emits a
    // parse error. Retain the encoded ampersand to avoid introducing one.
    if (text[index] === '#') return false;

    let end = index;
    while (end < text.length && isReferenceBodyCharacter(text[end])) {
        if (end - index >= ampersandLookaheadLimit) {
            return false;
        }
        end++;
    }

    if (end === text.length && !inAttribute) {
        // The "&" would end up at the very end of a text node, and another
        // module may still drop the node that currently separates it from the
        // following text. An attribute value in contrast is always terminated
        // by its quote, by whitespace, or by the end of the tag.
        return false;
    }

    // ";" ends a reference, and "=" is what keeps a semicolon-less reference
    // undecoded inside an attribute value, so a single character of context
    // after the body is enough.
    const terminator = text[end];
    const probe = '&' + text.slice(index, end) + (terminator === ';' || terminator === '=' ? terminator : '');

    return decodeLikeParser(probe, inAttribute) === probe;
}

function decodeReferences(text: string, context: DecodeContext): string {
    if (text.indexOf('&') === -1) {
        return text;
    }

    const result = text.replace(referencePattern, (match: string, offset: number) => {
        const decoded = resolveReference(match, context.decodeAll);
        if (decoded === null) {
            return match;
        }

        // Text is emitted verbatim. The renderer escapes attribute delimiters.
        if (!context.inAttribute && decoded.includes('<')) return match;
        if (context.keepNumericQuote && match === '&#34;') return match;

        // The decoded output must be shorter than the reference to be worth it.
        if (Buffer.byteLength(decoded) >= match.length) {
            return match;
        }

        if (decoded.indexOf('&') !== -1) {
            if (!isUnambiguousAmpersand(text, offset + match.length, context.inAttribute)) {
                return match;
            }
        }

        return decoded;
    });

    // Decoding can complete an existing reference even without emitting "&":
    // "&co&#112;y;" becomes "&copy;" and "&#6&#48;;" becomes "&#60;".
    // Check every changed result, including neighbours of decoded ampersands.
    if (result !== text && decodeLikeParser(result, context.inAttribute) !== decodeLikeParser(text, context.inAttribute)) {
        return text;
    }

    return result;
}

function createAttributeReferenceMinifier(moduleOptions: MinifyCharacterReferencesOptions, options: RenderOptions) {
    const decodeAll = typeof moduleOptions === 'object' && moduleOptions.decodeAll === true;
    const context: DecodeContext = { decodeAll, inAttribute: true };
    return (name: string, value: string) => {
        const decoded = decodeReferences(value, context);
        // A five-byte numeric quote can expand to six bytes as &quot;.
        if (decoded !== value && value.includes('&#34;')) {
            const kept = decodeReferences(value, { ...context, keepNumericQuote: true });
            if (Buffer.byteLength(renderAttribute(name, kept, options)) < Buffer.byteLength(renderAttribute(name, decoded, options))) return kept;
        }
        return decoded;
    };
}

/** Include the reference pass that runs after URL and JSON transformations. */
export function createAttributeSizer(tree: HtmlNode[], { options, renderOptions }: ProcessingContext) {
    const minify = options.minifyCharacterReferences && !renderOptions.xmlMode
        ? createAttributeReferenceMinifier(options.minifyCharacterReferences, renderOptions)
        : undefined;
    const protectedNodes = minify && collectProtectedNodes(tree);
    return (node: HtmlElement, name: string, value: string) => {
        if (minify && protectedNodes?.get(node) !== 'all') value = minify(name, value);
        return Buffer.byteLength(renderAttribute(name, value, renderOptions));
    };
}

export const minifyCharacterReferencesModule: HtmlnanoModule<MinifyCharacterReferencesOptions> = function minifyCharacterReferences(moduleOptions, { parserOptions, renderOptions }) {
    if (parserOptions.xmlMode) return {};
    let protectedNodes: ReturnType<typeof collectProtectedNodes>;
    const minifyAttributeReferences = createAttributeReferenceMinifier(moduleOptions, renderOptions);
    const context: DecodeContext = {
        decodeAll: typeof moduleOptions === 'object' && moduleOptions.decodeAll === true,
        inAttribute: false
    };

    return {
        run(tree) {
            protectedNodes = collectProtectedNodes(tree);
            // Root text has no element visitor. A protected root element
            // contains <plaintext>, which consumes all following siblings.
            for (const node of tree) {
                if (node.type === 'element' && protectedNodes.has(node)) break;
                if (node.type === 'text') node.value = decodeReferences(node.value, context);
            }
        },
        visit(node) {
            const protection = protectedNodes.get(node);
            if (protection === 'all') return;
            for (const [name, value] of Object.entries(node.attrs)) {
                if (typeof value === 'string') node.attrs[name] = minifyAttributeReferences(name, value);
            }

            if (protection || !node.children.length || rawTextElements.has(getTagName(node))) return;
            for (const child of node.children) {
                if (child.type === 'text') child.value = decodeReferences(child.value, context);
            }
        }
    };
};
