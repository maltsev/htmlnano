import { trimAsciiWhitespace } from './trimAsciiWhitespace.js';
import type { HtmlAttributes } from '../../types.js';

export function getScriptType(attrs: HtmlAttributes): string {
    if ('type' in attrs) {
        const type = typeof attrs.type === 'string' ? attrs.type : '';
        // Only an actually empty type defaults to JavaScript. Whitespace alone
        // becomes a data block, and type takes precedence over language.
        return type === ''
            ? 'text/javascript'
            : trimAsciiWhitespace(type).toLowerCase();
    }

    return attrs.language ? `text/${attrs.language}`.toLowerCase() : 'text/javascript';
}
