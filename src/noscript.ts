import type { HtmlElement } from './types.js';

// With scripting enabled, even a delimiter inside a string or comment
// ends the raw text. Keep a fallback for transforms that introduce one.
export const noscriptSource = new WeakMap<HtmlElement, string>();
export const noscriptEnd = /<\/noscript(?=[\t\n\f\r />])/i;
