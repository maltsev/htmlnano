import type { HtmlnanoPreset } from '../types.js';
import safePreset from './safe.js';

/**
 * A safe preset for AMP pages (https://www.ampproject.org)
 */
export default { ...safePreset,
    collapseBooleanAttributes: {
        amphtml: true
    },
    minifyJs: false
} as HtmlnanoPreset;
