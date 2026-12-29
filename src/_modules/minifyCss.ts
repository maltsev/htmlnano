import type { ModuleSettings } from './index.js';
import { decodeAttribute, encodeAttribute } from '../entities';
import { attributeKey } from '../names';
import { walkElements } from '../tree';
import { extractCssFromStyleNode, hasOwn, isCssStyleType, isStyleNode, optionalImport, stripCssCdata, wrapCssCdata } from '../helpers';
import type { Root } from 'postcss';
import type { HtmlnanoModule } from '../types.js';
import type { Options as CssnanoOptions } from 'cssnano';
import { recoverCss } from './helpers/recoverCss';

type Cssnano = typeof import('cssnano').default;

const postcssOptions = {
    // Prevent the following warning from being shown:
    // > Without `from` option PostCSS could generate wrong source map and will not find Browserslist config.
    // > Set it to CSS file path or to `undefined` to prevent this warning.
    from: undefined
};

type CssJob = {
    css: string;
    updates: Array<(css: string, recovered?: boolean) => void>;
};

type MinifyCssOptions = CssnanoOptions & { recoverSyntaxErrors?: boolean };

/** Minify CSS with cssnano */
export const minifyCssModule: HtmlnanoModule<ModuleSettings<'minifyCss'>> = (userOptions, { options, state }) => ({
    async run(tree) {
        const { recoverSyntaxErrors, ...cssnanoOptions }: MinifyCssOptions = typeof userOptions === 'object' ? userOptions : {};
        const styleJobs = new Map<string, CssJob>();
        const inlineJobs = new Map<string, CssJob>();

        walkElements(tree, (node) => {
            // Skip SRI, reasons are documented in "minifyJs" module
            if (hasOwn(node.attrs, attributeKey(node, 'integrity')) || state.recoveredStyles?.has(node)) {
                return;
            }

            const styleKey = attributeKey(node, 'style');
            const style = node.attrs[styleKey];
            if (isStyleNode(node) && isCssStyleType(node)) {
                const css = extractCssFromStyleNode(node);
                if (css && css.trim() !== '') {
                    const { strippedCss, isCdataWrapped } = stripCssCdata(css);
                    addCssJob(styleJobs, strippedCss, (minifiedCss, recovered) => {
                        const output = wrapCssCdata(minifiedCss, isCdataWrapped);
                        if (recovered) {
                            if (Buffer.byteLength(output) >= Buffer.byteLength(css)
                                || (isCdataWrapped && minifiedCss.includes(']]>'))) return;
                            if (options.removeUnusedCss) {
                                state.recoveredStyles ??= new WeakSet();
                                state.recoveredStyles.add(node);
                            }
                        }
                        node.children = [{ type: 'text', value: output }];
                    }, `${isCdataWrapped}:${strippedCss}`);
                }
            } else if (typeof style === 'string' && style.trim() !== '') {
                // A declaration list needs a temporary rule for cssnano to parse it.
                addCssJob(inlineJobs, `a{${decodeAttribute(style)}}`, (minifiedCss) => {
                    node.attrs[styleKey] = encodeAttribute(minifiedCss.substring(2, minifiedCss.length - 1));
                });
            }
        });

        if (styleJobs.size === 0 && inlineJobs.size === 0) {
            return;
        }

        const [cssnano, postcss] = await Promise.all([
            optionalImport<Cssnano>('cssnano', 'minifyCss', options.skipInternalWarnings),
            optionalImport<typeof import('postcss').default>('postcss', 'minifyCss', options.skipInternalWarnings)
        ]);

        if (!cssnano || !postcss) {
            return;
        }

        await Promise.all([
            processCssJobs(styleJobs, postcss, cssnano, cssnanoOptions, { recoverSyntaxErrors: recoverSyntaxErrors === true }),
            processCssJobs(inlineJobs, postcss, cssnano, cssnanoOptions, { inline: true })
        ]);
    }
});

function getInlineCssnanoOptions(config: CssnanoOptions): CssnanoOptions {
    // cssnano rejects inline overrides alongside a configuration file.
    if (config.configFile !== undefined) return config;

    // cssnano tags presets across package copies, where function identity differs.
    const presetName: unknown = typeof config.preset === 'function' && Reflect.get(config.preset, Symbol.for('cssnano.presetName'));
    if (presetName === 'lite') return config;

    const disable = new Set(config.disable);
    const excluded = ['minifySelectors', 'minifyParams', 'normalizeCharset', 'uniqueSelectors', 'normalizeUnicode'] as const;
    // A single attribute lacks the context to rename animations or rebase z-index.
    const plugins = presetName === 'advanced' ? [...excluded, 'reduceIdents', 'zindex'] as const : excluded;
    for (const name of plugins) {
        if (!config.options || !Object.prototype.hasOwnProperty.call(config.options, name)) disable.add(name);
    }

    return {
        ...config,
        disable: [...disable],
        options: disable.has('merge') ? config.options : { merge: { rules: false }, ...config.options }
    } as CssnanoOptions;
}

function addCssJob(jobs: Map<string, CssJob>, css: string, update: CssJob['updates'][number], key = css): void {
    const job = jobs.get(key);
    if (job) {
        job.updates.push(update);
    } else {
        jobs.set(key, { css, updates: [update] });
    }
}

// cssnano 10.2 expands empty border shorthands before discarding empty declarations.
function hasEmptyBorderShorthand(root: Root): boolean {
    return root.walkDecls(/^border-(?:color|style|width)$/i, (decl) => {
        if (!decl.value.trim()) return false;
        return undefined;
    }) === false;
}

async function processCssJobs(
    jobs: Map<string, CssJob>,
    postcss: typeof import('postcss').default,
    cssnano: Cssnano,
    cssnanoOptions: CssnanoOptions,
    { inline, recoverSyntaxErrors }: { inline?: boolean; recoverSyntaxErrors?: boolean }
): Promise<void> {
    if (jobs.size === 0) return;

    // Parse each input before batching or running plugins so a malformed job
    // cannot affect any other styles.
    const parsedJobs: Array<{ job: CssJob; root: Root }> = [];
    for (const job of jobs.values()) {
        try {
            const root = postcss.parse(job.css, postcssOptions);
            if (/border-/i.test(job.css) && hasEmptyBorderShorthand(root)) continue;
            // CSS ignores top-level HTML comment openers. cssnano escapes the
            // '<' as part of the selector instead, changing which elements match.
            if (!inline && root.nodes.some(node => node.type === 'rule' && node.selector.startsWith('<!--'))) continue;
            parsedJobs.push({ job, root });
        } catch (error) {
            if (!(error instanceof postcss.CssSyntaxError)) throw error;
            if (recoverSyntaxErrors) {
                const output = recoverCss(job.css, error, postcss);
                // CSS strings can be valid CSS and still terminate HTML raw text.
                if (output !== undefined && !/<\/style(?=[\t\n\f\r />]|$)/i.test(output)) {
                    job.updates.forEach(update => update(output, true));
                }
            }
        }
    }
    if (parsedJobs.length === 0) return;

    // Explicit options keep local cssnano.config.js files out of the default preset.
    const useDefaults = Object.keys(cssnanoOptions).length === 0;
    const processor = cssnano(inline
        ? getInlineCssnanoOptions(cssnanoOptions)
        : useDefaults ? { options: {} } : cssnanoOptions);

    if (inline && useDefaults && parsedJobs.length > 1) {
        const roots = parsedJobs.map(({ root }) => root);
        // Only batch declaration lists. Nested rules and at-rules can introduce
        // state shared between roots.
        const declarationLists = roots.every(root => root.nodes.length === 1
            && root.first?.type === 'rule' && root.first.selector === 'a'
            && root.first.nodes.every(node => node.type === 'decl' || node.type === 'comment'));

        if (declarationLists) {
            // A Document shares plugin preparation (including Browserslist/caniuse
            // checks), while Once/OnceExit still run on each independent Root.
            await processor.process(postcss.document({ nodes: roots }), postcssOptions);
            parsedJobs.forEach(({ job }, index) => {
                const css = roots[index].toString();
                job.updates.forEach(update => update(css));
            });
            return;
        }
    }

    await Promise.all(parsedJobs.map(async ({ job, root }) => {
        const result = await processor.process(root, postcssOptions);
        job.updates.forEach(update => update(result.css));
    }));
}
