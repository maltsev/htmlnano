import type { HtmlnanoPreset } from '../types.js';

/**
 * Preserve browser-parsed HTML behavior under standards-compliant HTML parsing.
 * Source serialization and XHTML/XML compatibility are not guaranteed.
 */
export default {
    /* ----------------------------------------
     * Attributes
     * ---------------------------------------- */
    // normalize the case of attribute names and values
    // normalizeAttributeValues will also normalize property value with invalid value default
    // See https://html.spec.whatwg.org/#invalid-value-default
    normalizeAttributeValues: true,
    // Attribute presence and source spelling are not guaranteed when browser behavior is unchanged.
    removeEmptyAttributes: true,
    collapseAttributeWhitespace: true,
    // Equivalent HTML syntax changes, including collapsed boolean attributes, are allowed.
    // collapseBooleanAttributes will also collapse those default state can be omitted.
    collapseBooleanAttributes: {
        amphtml: false
    },
    deduplicateAttributeValues: true,

    minifyAttributes: {
        metaContent: true,
        redundantWhitespaces: 'safe'
    },
    sortAttributesWithLists: 'alphabetical',

    /* ----------------------------------------
     * Minify HTML content
     * ---------------------------------------- */
    // Empty/redundant whitespace may be removed when browser-parsed behavior is preserved.
    collapseWhitespace: 'conservative',
    // Character-reference spelling is source serialization, not part of the compatibility promise.
    minifyCharacterReferences: true,
    // Comments covered by the safe mode are an explicit exception to DOM/source preservation.
    removeComments: 'safe',
    // Omit eligible end tags, but retain every explicit start tag.
    removeOptionalTags: {
        removeStartTags: false
    },
    // Canonicalize only an already-short HTML5 doctype, preserving document mode.
    normalizeDoctype: 'html5',
    removeAttributeQuotes: true,
    /* ----------------------------------------
     * Minify inline <style>, <script> and <svg> tag
     * ---------------------------------------- */
    minifyCss: {},
    minifyHtmlTemplate: true,
    minifyJs: {},
    minifyJson: true,
    minifySvg: {
        plugins: [
            {
                name: 'preset-default',
                params: {
                    overrides: {
                        collapseGroups: false,
                        convertShapeToPath: false
                    }
                }
            }
        ]
    }
} as HtmlnanoPreset;
