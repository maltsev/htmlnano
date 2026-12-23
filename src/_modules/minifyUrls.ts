import { render } from '../render.js';
import { walk } from '../tree.js';
import type { HtmlElementNode, HtmlnanoModule, HtmlnanoOptions } from '../types.js';
import type RelateUrl from 'relateurl';
import { decodeHTMLAttribute } from 'entities';
import { Buffer } from 'node:buffer';
import { getTagName, optionalImport } from '../helpers';
import { isSrcsetAttribute, parseSrcset } from './collapseAttributeWhitespace.js';
import { escapeAttributeQuotes } from './helpers/attributeQuoting.js';
import { collectProtectedNodes, createAttributeReferenceMinifier } from './minifyCharacterReferences.js';

const tagsHasHrefAttributes = new Set([
    'a',
    'area',
    'link',
    'base'
]);

const attributesOfImgTagHasUriValues = new Set([
    'src',
    'longdesc'
]);

const attributesOfObjectTagHasUriValues = new Set([
    'classid',
    'codebase',
    'data'
]);

const tagsHasCiteAttributes = new Set([
    'blockquote',
    'q',
    'ins',
    'del'
]);

const tagsHasSrcAttributes = new Set([
    'audio',
    'embed',
    'iframe',
    'img',
    'input',
    'script',
    'track',
    'video',
    /**
     * https://html.spec.whatwg.org/#attr-source-src
     *
     * Although most of browsers recommend not to use "src" in <source>,
     * but technically it does comply with HTML Standard.
     */
    'source'
]);

const isUriTypeAttribute = (tag: string, attr: string) => {
    return (
        tagsHasHrefAttributes.has(tag) && attr === 'href'
        || tag === 'img' && attributesOfImgTagHasUriValues.has(attr)
        || tag === 'object' && attributesOfObjectTagHasUriValues.has(attr)
        || tagsHasCiteAttributes.has(tag) && attr === 'cite'
        || tag === 'form' && attr === 'action'
        || tag === 'head' && attr === 'profile'
        || tagsHasSrcAttributes.has(tag) && attr === 'src'
    );
};

type MinifyUrlsOptions = HtmlnanoOptions['minifyUrls'] | Partial<URL> | undefined;

const processModuleOptions = (options: MinifyUrlsOptions) => {
    // The stable relateurl (0.2.7) works with string base URLs, so normalize a
    // URL instance into a string. (relateurl@1.0.0-alpha switched to the WHATWG
    // URL API; revisit this once/if that reaches a stable release.)
    if (typeof options === 'string') return options;
    if (options instanceof URL) return options.toString();

    return false;
};

const isLinkRelCanonical = (node: HtmlElementNode) => {
    const { attrs } = node;
    if (getTagName(node) !== 'link') return false;

    for (const [attrName, attrValue] of Object.entries(attrs)) {
        if (attrName.toLowerCase() === 'rel' && typeof attrValue === 'string'
            && decodeHTMLAttribute(attrValue).toLowerCase().split(/[\t\n\f\r ]+/).includes('canonical')) return true;
    }

    return false;
};

const JAVASCRIPT_URL_PROTOCOL = 'javascript:';

/** Convert absolute url into relative url */
export const minifyUrlsModule: HtmlnanoModule<HtmlnanoOptions['minifyUrls']> = {
    async onTree(tree, { options, parserOptions, renderOptions }, moduleOptions) {
        const promises: Promise<unknown>[] = [];

        const urlBase = processModuleOptions(moduleOptions);

        // Invalid configuration, return tree directly
        if (!urlBase) return tree;

        const RelateUrl = await optionalImport<typeof import('relateurl')>('relateurl', 'minifyUrls', options.skipInternalWarnings);
        const srcset = await optionalImport<typeof import('srcset')>('srcset', 'minifyUrls', options.skipInternalWarnings);
        const terser = await optionalImport<typeof import('terser')>('terser', 'minifyUrls', options.skipInternalWarnings);

        // Keep the instance local to this run and retain explicit index resources.
        const relateUrlInstance = RelateUrl ? new RelateUrl(urlBase, { removeDirectoryIndexes: false }) : null;
        const base = URL.parse(urlBase);
        const decoded = parserOptions.decodeEntities === true;
        const unquote = !parserOptions.xmlMode && options.removeAttributeQuotes;
        const quoting = { ...renderOptions };
        const minifyAttributeReferences = options.minifyCharacterReferences
            ? createAttributeReferenceMinifier(options.minifyCharacterReferences)
            : undefined;
        if (unquote) {
            if (typeof unquote === 'object' && unquote.force) quoting.quoteAllAttributes = false;
            quoting.quoteAllAttributes ??= false;
        }

        function encodeUrlAttribute(value: string) {
            return escapeAttributeQuotes(value.replace(/&/g, '&amp;'), quoting);
        }

        let hasBaseHref = false;
        walk(tree, (node) => {
            if (node.type !== 'element') return node;
            if (getTagName(node) === 'base'
                && Object.keys(node.attrs).some(name => name.toLowerCase() === 'href')) {
                hasBaseHref = true;
            }
            return node;
        });

        const protectedNodes = minifyAttributeReferences && !hasBaseHref ? collectProtectedNodes(tree) : undefined;
        walk(tree, (node) => {
            if (node.type !== 'element') return node;

            const tag = getTagName(node);
            if (!tag) return node;
            // A document's <base> can override the configured URL. Preserve its
            // URLs rather than resolving against the wrong base (including <base> itself).
            if (hasBaseHref) return node;

            // Prevent link[rel=canonical] being processed
            // Can't be excluded by isUriTypeAttribute()
            if (isLinkRelCanonical(node)) return node;

            const element = node;
            function attributeSize(value: string) {
                // Measure the attribute after character reference and quote handling.
                if (minifyAttributeReferences && protectedNodes?.get(element) !== 'all') {
                    value = minifyAttributeReferences(value, quoting);
                }
                const escaped = unquote ? escapeAttributeQuotes(value, quoting) : value;
                const probe = { ...element, tag: 'div', attrs: { value: escaped }, children: [] };
                return Buffer.byteLength(render(probe, quoting));
            }

            function urlSize(value: string) {
                return attributeSize(encodeUrlAttribute(value));
            }

            for (const [attrName, attrValue] of Object.entries(node.attrs)) {
                const attrNameLower = attrName.toLowerCase();

                if (isUriTypeAttribute(tag, attrNameLower)) {
                    if (typeof attrValue !== 'string') continue;

                    const value = decoded ? attrValue : decodeHTMLAttribute(attrValue);
                    const javascriptMatch = getJavaScriptUrlMatch(value);
                    if (javascriptMatch) {
                        promises.push(minifyJavaScriptUrl(node, attrName, javascriptMatch, terser));
                        continue;
                    }

                    if (relateUrlInstance && base) {
                        const resource = attrNameLower === 'src';
                        const related = relateUrlValue(relateUrlInstance, value, base, resource ? urlSize : undefined);
                        if (related !== value) {
                            const encoded = resource ? encodeUrlAttribute(related) : related.replace(/&/g, '&amp;');
                            if (!resource || attributeSize(encoded) < attributeSize(attrValue)) {
                                node.attrs[attrName] = encoded;
                            }
                        }
                    }

                    continue;
                }

                if (isSrcsetAttribute(attrNameLower, tag)) {
                    if (srcset && typeof attrValue === 'string') {
                        try {
                            const value = decoded ? attrValue : decodeHTMLAttribute(attrValue);
                            const candidates = parseSrcset(value);
                            const parsedSrcset = srcset.parseSrcset(value, { strict: true });
                            const roundTripped = parseSrcset(srcset.stringifySrcset(parsedSrcset));
                            // The dependency's loose tokenizer can skip short URLs or
                            // reinterpret descriptors. Only use it when both parsers agree.
                            if (!candidates || !roundTripped || candidates.length !== roundTripped.length
                                || candidates.some((candidate, index) => candidate.url !== roundTripped[index].url
                                    || candidate.descriptors.join(' ') !== roundTripped[index].descriptors.join(' '))) {
                                continue;
                            }

                            const quoted = candidates.length > 1 || candidates[0].descriptors.length > 0;
                            function candidateSize(url: string) {
                                // A URL token cannot introduce separators or descriptors.
                                if (/^,|,$|[\t\n\f\r ]/.test(url)) return Infinity;
                                return urlSize(quoted ? url + ' 1x' : url);
                            }
                            const related = srcset.stringifySrcset(parsedSrcset.map(item => ({
                                ...item,
                                url: relateUrlInstance && base
                                    ? relateUrlValue(relateUrlInstance, item.url, base, candidateSize)
                                    : item.url
                            })));
                            if (related !== value) {
                                const encoded = encodeUrlAttribute(related);
                                if (attributeSize(encoded) < attributeSize(attrValue)) node.attrs[attrName] = encoded;
                            }
                        } catch {
                            // Invalid srcset values are left unchanged.
                        }
                    }

                    continue;
                }
            }

            return node;
        });

        if (promises.length > 0) return Promise.all(promises).then(() => tree);
        return Promise.resolve(tree);
    }
};

type JavaScriptUrlMatch = {
    leadingWhitespace: string;
    code: string;
};

const javascriptUrlRegex = /^([\t\n\f\r ]*)(javascript:)([\s\S]*)$/i;

function getJavaScriptUrlMatch(url: string): JavaScriptUrlMatch | null {
    const match = javascriptUrlRegex.exec(url);
    // Browsers remove tabs and newlines during URL parsing, even inside JS
    // strings. Leave such inputs intact rather than minifying different code.
    if (!match || /[\t\n\r]/.test(match[3])) return null;

    return {
        leadingWhitespace: match[1],
        code: match[3]
    };
}

function relateUrlValue(relateUrl: RelateUrl, value: string, base: URL, getSize?: (value: string) => number) {
    if (!value.trim() || /^[\t\n\f\r ]*[#?]/.test(value)) return value;

    const original = URL.parse(value, base);
    if (!original || (original.protocol !== 'http:' && original.protocol !== 'https:')) return value;

    let related = value;
    try {
        // Empty src/srcset URLs have special behavior before URL resolution.
        // Use an explicit directory reference if it still resolves identically.
        related = relateUrl.relate(value) || './';
        // A colon in the first path segment becomes a scheme after shortening.
        // In particular, /javascript:... must never become executable code.
        if (/^[a-z][a-z0-9+.-]*:/i.test(related) && !/^https?:/i.test(related)) {
            related = './' + related;
        }
    } catch {
        // The legacy parser can fail even when the browser accepts the URL.
    }

    // The legacy parser can change queries, repeated slashes, or URL delimiters.
    if (!getSize) return URL.parse(related, base)?.href === original.href ? related : value;

    const candidates = [related];
    if (original.protocol === base.protocol) {
        // Keep the original path and query spelling, including literal commas.
        candidates.push(value.replace(/^[\t\n\f\r ]*https?:(?=\/\/)/i, ''));
    }

    let shortest = value;
    let shortestSize: number | undefined;
    for (const candidate of candidates) {
        if (candidate === value || URL.parse(candidate, base)?.href !== original.href) continue;
        shortestSize ??= getSize(value);
        const size = getSize(candidate);
        if (size < shortestSize) {
            shortest = candidate;
            shortestSize = size;
        }
    }
    return shortest;
}

function minifyJavaScriptUrl(
    node: HtmlElementNode,
    attrName: string,
    match: JavaScriptUrlMatch,
    terser: typeof import('terser') | null
) {
    if (!terser) return Promise.resolve();

    let source: string;
    try {
        // JavaScript URLs are percent-decoded before being evaluated.
        source = decodeURIComponent(match.code);
    } catch {
        return Promise.resolve();
    }

    return terser
        .minify(source, {
            // URL scripts run at global scope, and their completion value can
            // replace the document. Avoid optimizations that discard that value.
            compress: { defaults: false, booleans: true },
            mangle: false,
            parse: { shebang: false }
        })
        .then(({ code }) => {
            if (code === undefined) return;
            // Protect literal percent signs from URL decoding, line breaks from
            // URL parsing, and ampersands from HTML character-reference decoding.
            const encoded = code.replace(/%/g, '%25')
                .replace(/\t/g, '%09').replace(/\n/g, '%0A').replace(/\r/g, '%0D')
                .replace(/&/g, '%26');
            node.attrs[attrName] = match.leadingWhitespace + JAVASCRIPT_URL_PROTOCOL + encoded;
        })
        .catch(() => undefined);
}
