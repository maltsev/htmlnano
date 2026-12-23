import type { HtmlElementNode } from '../../types.js';
import type { CssSyntaxError } from 'postcss';

// Share the recovered nodes only within one htmlnano invocation, even when
// a custom preset puts pruning after minification.
export const recoveredStyles = new WeakMap<object, WeakSet<HtmlElementNode>>();

export function recoverCss(
    css: string,
    error: CssSyntaxError,
    postcss: typeof import('postcss').default
): string | undefined {
    if (!/^Unknown word(?: |$)/.test(error.reason)) return;

    // A custom property name cannot contain two identifiers. Only repair this
    // shape with a plain value, so recovery cannot consume a nested CSS block.
    const declarations = new Map<number, number>();
    const masked = css.replace(/(?<=[{;])([\t\n\f\r ]*)(--[\w-]+[\t\n\f\r ]+)([-_a-zA-Z][\w-]*)([\t\n\f\r ]*:[\t\n\f\r \w,.%#/+!-]*(?:;|(?=})))/g,
        (match: string, before: string, name: string, word: string, value: string, offset: number) => {
            declarations.set(offset + before.length, offset + match.length);
            return before + name + ' '.repeat(word.length) + value;
        });
    if (declarations.size === 0) return;

    try {
        // Parse with the extra word masked to confirm that each match really
        // belongs to a declaration, including matches inside comments or strings.
        const root = postcss.parse(masked);
        let output = '';
        let end = 0;
        root.walkDecls((decl) => {
            const start = decl.source!.start!.offset;
            const next = declarations.get(start);
            if (next !== undefined && decl.parent!.type === 'rule') {
                output += css.slice(end, start);
                end = next;
                declarations.delete(start);
            }
        });
        if (declarations.size > 0) return;

        // Keep the original spelling and order of all surviving CSS. Minifiers
        // can rewrite custom property values that are observable in the browser.
        output += css.slice(end);
        postcss.parse(output);
        return output;
    } catch (error) {
        if (!(error instanceof postcss.CssSyntaxError)) throw error;
    }
    return undefined;
}
