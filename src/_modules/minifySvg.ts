import type { ModuleSettings } from './index.js';
import { asciiLowercase } from '../names.js';
import { render } from '../render.js';
import { walkElements } from '../tree.js';
import { getTagName, optionalImport } from '../helpers.js';
import { decodeHTMLStrict, decodeXML } from 'entities';
import type { HtmlnanoModule, HtmlNode } from '../types.js';
import type { Config as SvgoConfig, PluginConfig } from 'svgo';

// Inline SVG IDs and definitions can be referenced by other SVGs, HTML, CSS, or JS.
// Optimizing one SVG at a time cannot determine whether they are unused or hidden.
const inlineSvgOverrides = {
    cleanupIds: false,
    removeUselessDefs: false,
    removeHiddenElems: false,
    // Inlining a local rule must not remove IDs/classes used elsewhere in the page.
    inlineStyles: { removeMatchedSelectors: false }
} as const;

// These HTML start tags make browsers leave foreign content, even when
// The parser represents them as SVG descendants.
// https://html.spec.whatwg.org/multipage/parsing.html#parsing-main-inforeign
const htmlBreakoutTags = new Set([
    'b', 'big', 'blockquote', 'body', 'br', 'center', 'code', 'dd', 'div', 'dl',
    'dt', 'em', 'embed', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'head', 'hr', 'i',
    'img', 'li', 'listing', 'menu', 'meta', 'nobr', 'ol', 'p', 'pre', 'ruby', 's',
    'small', 'span', 'strong', 'strike', 'sub', 'sup', 'table', 'tt', 'u', 'ul', 'var'
]);

/** Minify SVG with SVGO */
export const minifySvgModule: HtmlnanoModule<ModuleSettings<'minifySvg'>> = (svgoOptions, { options }) => ({
    async run(tree) {
        const svgo = await optionalImport<typeof import('svgo')>('svgo', 'minifySvg', options.skipInternalWarnings);

        if (!svgo) return;

        const resolvedSvgoOptions = resolveSvgoOptions(svgoOptions);
        const svgoOptionsWithDefaults = applySvgoDefaults(resolvedSvgoOptions);

        walkElements(tree, (node) => {
            if (getTagName(node) !== 'svg') return;

            // SVGO parses/serializes XML, which can corrupt embedded HTML and
            // turn escaped raw-text content into executable markup.
            if (containsHtmlContent(node)) return;

            const svgStr = render(node, { closingSingleTag: 'slash', quoteAllAttributes: true });
            if (hasUnsafeNumericReferences(svgStr)) return;

            try {
                const result = svgo.optimize(svgStr, svgoOptionsWithDefaults);
                return { type: 'raw', value: result.data };
            } catch (error) {
                const isSvgoParserError = Boolean(
                    error
                    && typeof error === 'object'
                    && 'name' in error
                    && error.name === 'SvgoParserError'
                );
                if (!isSvgoParserError) {
                    if (!options.skipInternalWarnings) {
                        console.error('htmlnano fails to minify the svg:');
                        console.error(error);
                    }
                    let fallbackSvgStr: string;
                    try {
                        fallbackSvgStr = svgo.optimize(svgStr, { plugins: [] }).data;
                    } catch {
                        fallbackSvgStr = svgStr;
                    }
                    return { type: 'raw', value: fallbackSvgStr };
                }
                // We return the node as-is
                return;
            }
        });
    }
});

function hasUnsafeNumericReferences(svg: string): boolean {
    for (const [reference] of svg.matchAll(/&#(?:[xX][\da-fA-F]+|\d+);/g)) {
        const xmlValue = decodeXML(reference);
        // HTML remaps some XML code points (notably C1 controls). A literal CR
        // is normalized to LF by HTML parsing, unlike a CR character reference.
        if (xmlValue !== decodeHTMLStrict(reference) || xmlValue === '\r') return true;
    }
    return false;
}

function containsHtmlContent(node: HtmlNode): boolean {
    if (node.type === 'raw') return true;
    if (node.type !== 'element') return false;

    const tag = asciiLowercase(node.tag);
    if (tag === 'foreignobject' || tag && htmlBreakoutTags.has(tag)) return true;
    if (tag === 'font' && Object.keys(node.attrs).some(name => (
        ['color', 'face', 'size'].includes(asciiLowercase(name))
    ))) return true;

    const content = node.children;
    // SVG title/desc are HTML integration points. The parser can emit title markup as text.
    if ((tag === 'title' || tag === 'desc') && content.some(child => (
        child.type !== 'text' || child.value.includes('<')
    ))) return true;

    return content.some(containsHtmlContent);
}

function resolveSvgoOptions(svgoOptions: SvgoConfig | boolean | null | undefined): SvgoConfig {
    if (!svgoOptions || svgoOptions === true) {
        return {};
    }
    return svgoOptions;
}

function applySvgoDefaults(svgoOptions: SvgoConfig): SvgoConfig {
    return {
        ...svgoOptions,
        multipass: svgoOptions.multipass ?? true,
        plugins: (svgoOptions.plugins ?? ['preset-default']).map(applyInlineSvgDefaults)
    };
}

function applyInlineSvgDefaults(plugin: PluginConfig): PluginConfig {
    if (plugin === 'preset-default') {
        return {
            name: plugin,
            params: { overrides: inlineSvgOverrides }
        };
    }
    if (typeof plugin !== 'object' || plugin === null || plugin.name !== 'preset-default' || 'fn' in plugin) {
        return plugin;
    }

    return {
        ...plugin,
        params: {
            ...plugin.params,
            overrides: {
                ...inlineSvgOverrides,
                ...plugin.params?.overrides
            }
        }
    };
}
