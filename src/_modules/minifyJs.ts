import type { HtmlAttributes, HtmlElement, HtmlnanoModule, HtmlNode, HtmlTree } from '../types.js';
import { decodeHTMLAttribute } from 'entities';
import { extractTextContentFromNode, getTagName, hasCdata, isEventHandler, optionalImport } from '../helpers';
import { redundantScriptTypes } from './removeRedundantAttributes.js';
import { getScriptType } from './helpers/getScriptType.js';

import type { MinifyOptions } from 'terser';

/** Minify JS with Terser */
export const minifyJsModule: HtmlnanoModule<MinifyOptions> = {
    async onTree(tree, options, terserOptions) {
        const terser = await optionalImport<typeof import('terser')>('terser', 'minifyJs', options.skipInternalWarnings);

        if (!terser) return tree;

        const promises: Promise<void>[] = [];
        const svgScripts = collectSvgScripts(tree);

        let p: Promise<void> | undefined;

        tree.walk((node) => {
            if (node.type !== 'element') return node;
            const nodeAttrs = normalizeScriptAttrs(node.attrs || {}, tree.options?.decodeEntities === true);

            /**
         * Skip SRI
         *
         * If the input <script /> has an SRI attribute, it means that the original <script /> could be trusted,
         * and should not be altered anymore.
         *
         * htmlnano is exactly an MITM that SRI is designed to protect from. If htmlnano or its dependencies get
         * compromised and introduces malicious code, then it is up to the original SRI to protect the end user.
         *
         * So htmlnano will simply skip <script /> that has SRI.
         * If developers do trust htmlnano, they should generate SRI after htmlnano modify the <script />.
         */
            if ('integrity' in nodeAttrs) {
                return node;
            }

            // Earlier passes, including an inner template run, can leave tag: false wrappers.
            if (getTagName(node) === 'script' && !('src' in nodeAttrs)) {
                const mimeType = getScriptType(nodeAttrs);
                if (redundantScriptTypes.has(mimeType) || mimeType === 'module') {
                    const scriptTerserOptions = resolveScriptTerserOptions(terserOptions, mimeType);
                    p = processScriptNode(node, scriptTerserOptions, terser, svgScripts.has(node));
                    if (p) {
                        promises.push(p);
                    }
                }
            }

            if (node.attrs) {
                promises.push(...processNodeWithOnAttrs(node, terserOptions, terser, tree.options?.decodeEntities === true));
            }

            return node;
        });

        return Promise.all(promises).then(() => {
            applySmartQuoteOptions(tree);
            return tree;
        });
    }
};

function normalizeScriptAttrs(attrs: HtmlAttributes, decoded: boolean) {
    const normalized = Object.create(null) as HtmlAttributes;
    for (const [name, value] of Object.entries(attrs)) {
        const normalizedName = name.toLowerCase();
        if (!(normalizedName in normalized)) {
            normalized[normalizedName] = typeof value === 'string' && !decoded ? decodeHTMLAttribute(value) : value;
        }
    }
    return normalized;
}

function stripCdata(js: string) {
    // Recognize only boundary comments, never markers inside strings or
    // template literals. Line wrappers must end at the line boundary.
    const leftStrippedJs = js.replace(/^\/\/[\t ]*<!\[CDATA\[[\t ]*(?:\r\n?|\n)/, '').replace(/^\/\*\s*<!\[CDATA\[\s*\*\//, '');
    if (leftStrippedJs === js) {
        return js;
    }

    const strippedJs = leftStrippedJs.replace(/(?:^|[\r\n])[\t ]*\/\/[\t ]*\]\]>$/, '').replace(/\/\*\s*\]\]>\s*\*\/$/, '');
    return leftStrippedJs === strippedJs ? js : strippedJs;
}

function resolveScriptTerserOptions(terserOptions: MinifyOptions, mimeType: string) {
    if (mimeType !== 'module' || terserOptions.module !== undefined) {
        return terserOptions;
    }

    return {
        ...terserOptions,
        module: true,
        toplevel: terserOptions.toplevel ?? false,
        compress: terserOptions.compress ?? false,
        mangle: terserOptions.mangle ?? false
    };
}

function resolveOnAttrTerserOptions(terserOptions: MinifyOptions) {
    const output = terserOptions.output;
    const format = terserOptions.format;

    const outputHasQuoteStyle = !!(output && typeof output === 'object' && 'quote_style' in output);
    const formatHasQuoteStyle = !!(format && typeof format === 'object' && 'quote_style' in format);

    // Handler bodies have implicit parameters (event, arguments, and the
    // window.onerror parameters). Treating their declarations as ordinary
    // function locals can rename them or fold them to undefined.
    const resolved: MinifyOptions = {
        ...terserOptions,
        module: false,
        toplevel: false,
        enclose: false,
        parse: { ...terserOptions.parse, ['bare_returns']: true, shebang: false },
        compress: terserOptions.compress === false
            ? false
            : {
                    ...(typeof terserOptions.compress === 'object' ? terserOptions.compress : {}),
                    module: false,
                    toplevel: false
                },
        mangle: terserOptions.mangle === false
            ? false
            : {
                    ...(typeof terserOptions.mangle === 'object' ? terserOptions.mangle : {}),
                    module: false,
                    toplevel: false
                }
    };

    if (outputHasQuoteStyle || formatHasQuoteStyle) {
        return resolved;
    }

    if (format && typeof format === 'object') {
        resolved.format = { ...format, ['quote_style']: 3 };
    }

    if (output && typeof output === 'object') {
        resolved.output = { ...output, ['quote_style']: 3 };
    }

    if (!format && !output) {
        resolved.output = { ['quote_style']: 3 };
    }

    return resolved;
}

function applySmartQuoteOptions(tree: HtmlTree) {
    const quoteState = analyzeTreeQuotes(tree);
    if (!quoteState.needsSmartQuotes || quoteState.hasMixedQuotes) {
        return;
    }

    tree.options ??= {};
    tree.options.quoteStyle ??= 0;
    tree.options.replaceQuote ??= false;
}

function analyzeTreeQuotes(tree: HtmlTree) {
    let needsSmartQuotes = false;
    let hasMixedQuotes = false;

    tree.walk((node) => {
        if (node.type !== 'element' || !node.attrs) {
            return node;
        }

        for (const [attrName, attrValue] of Object.entries(node.attrs)) {
            if (typeof attrValue !== 'string') {
                continue;
            }

            const hasDoubleQuote = attrValue.includes('"');
            const hasSingleQuote = attrValue.includes('\'');

            if (hasDoubleQuote && isEventHandler(attrName, node.tag || undefined)) {
                needsSmartQuotes = true;
            }

            if (hasDoubleQuote && hasSingleQuote) {
                hasMixedQuotes = true;
            }

            if (needsSmartQuotes && hasMixedQuotes) {
                return node;
            }
        }

        return node;
    });

    return {
        needsSmartQuotes,
        hasMixedQuotes
    };
}

function collectSvgScripts(nodes: HtmlNode[], inSvg = false, scripts = new WeakSet<object>()): WeakSet<object> {
    for (const node of nodes) {
        if (node.type !== 'element') continue;
        const tag = getTagName(node);
        const svgContent = tag === 'svg' || (inSvg && !['foreignobject', 'desc', 'title', 'math'].includes(tag));
        if (svgContent && tag === 'script') scripts.add(node);
        if (node.content) collectSvgScripts(node.content, svgContent, scripts);
    }
    return scripts;
}

function processScriptNode(scriptNode: HtmlElement, terserOptions: MinifyOptions, terser: typeof import('terser'), inSvg: boolean) {
    if (hasCdata(scriptNode)) return;
    let js = extractTextContentFromNode(scriptNode).trim();
    if (!js.length) {
        return;
    }

    // Improve performance by avoiding calling stripCdata again and again
    let isCdataWrapped = false;
    const isBareCdata = inSvg && js.startsWith('<![CDATA[') && js.endsWith(']]>');
    if (isBareCdata) {
        js = js.slice(9, -3).replace(/\]\]><!\[CDATA\[/g, '');
    } else if (js.includes('CDATA')) {
        const strippedJs = stripCdata(js);
        isCdataWrapped = js !== strippedJs;
        js = strippedJs;
    }

    return terser
        .minify(js, terserOptions)
        .then((result) => {
            if ('error' in result) {
                throw new Error(result.error as string);
            }

            if (result.code === undefined) {
                return;
            }

            let content = result.code;
            if (isBareCdata) {
                // Split any newly printed terminator across adjacent sections.
                content = '<![CDATA[' + content.replace(/\]\]>/g, ']]]]><![CDATA[>') + ']]>';
            } else if (isCdataWrapped) {
                content = '/*<![CDATA[*/' + content + '/*]]>*/';
            }

            // Terser normally escapes these markers, but inline_script:false
            // and custom preambles can introduce live markup or make HTML's
            // script tokenizer swallow the closing tag and following content.
            const escapedStart = content.indexOf('<!--');
            if (/<\/script(?=[\t\n\f\r />])/i.test(content)
                || (escapedStart !== -1 && /<script(?=[\t\n\f\r />])/i.test(content.slice(escapedStart + 4)))) {
                return;
            }

            scriptNode.content = [{ type: 'text', value: content }];
        })
        .catch((error: unknown) => {
            if (isTerserParseError(error)) return;
            throw error;
        });
}

function processNodeWithOnAttrs(node: HtmlElement, terserOptions: MinifyOptions, terser: typeof import('terser'), decoded = false) {
    const onAttrTerserOptions = resolveOnAttrTerserOptions(terserOptions);

    const promises: Promise<void>[] = [];
    if (!node.attrs) {
        return promises;
    }

    for (const attrName in node.attrs) {
        if (!isEventHandler(attrName, node.tag || undefined)) {
            continue;
        }

        const attrValue = node.attrs[attrName];
        if (typeof attrValue !== 'string') {
            continue;
        }

        const js = decoded ? attrValue : decodeHTMLAttribute(attrValue);
        const promise = terser
            .minify(js, onAttrTerserOptions)
            .then(({ code }) => {
                if (code !== undefined) {
                    // Encode ampersands so newly printed character references
                    // cannot become quotes or executable code in the browser.
                    node.attrs![attrName] = code.replace(/&/g, '&amp;');
                }
            })
            .catch((error: unknown) => {
                // Skip invalid inline handler code and preserve the original value.
                if (isTerserParseError(error)) {
                    return;
                }

                throw error;
            });
        promises.push(promise);
    }

    return promises;
}

function isTerserParseError(error: unknown) {
    if (!(error instanceof Error)) {
        return false;
    }

    // Terser uses SyntaxError for JS_Parse_Error, with source coordinates.
    // A callback can throw an ordinary SyntaxError, which must still propagate.
    return error.name === 'SyntaxError'
        && 'line' in error && typeof error.line === 'number'
        && 'col' in error && typeof error.col === 'number'
        && 'pos' in error && typeof error.pos === 'number';
}
