import type { HtmlnanoPreset } from '../types.js';
import safePreset from './safe';

/**
 * Maximal minification (might break some pages)
 */
export default {
    ...safePreset,
    collapseAttributeWhitespace: { style: true },
    removeRedundantAttributes: true,
    removeXmlLeftovers: true,
    sortAttributes: true,
    collapseWhitespace: 'all',
    minifyCharacterReferences: {
        decodeAll: true
    },
    removeComments: 'all',
    removeEmptyElements: {
        removeWithAttributes: 'presentational'
    },
    minifyConditionalComments: true,
    removeOptionalTags: true,
    normalizeDoctype: true,
    removeAttributeQuotes: true,
    minifyAttributes: {
        metaContent: true,
        redundantWhitespaces: 'aggressive'
    },
    // JSON data attributes may still have consumers that depend on literal values.
    minifyJson: {
        autoDetect: true
    },
    mergeScripts: true,
    mergeStyles: true,
    removeUnusedCss: {
        tool: 'purgeCSS'
    },
    minifyCss: {
        preset: 'default'
    },
    // Terser keeps `@license`/`@preserve`/`/*!` comments by default. Dropping them
    // is a legal decision, not a technical one, so it only happens in `max`.
    minifyJs: {
        format: {
            comments: false
        }
    },
    minifySvg: {}
} as HtmlnanoPreset;
