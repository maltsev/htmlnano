import type { match } from './tree.js';
import type { RenderOptions, render } from './render.js';
import type { ParserOptions, parser } from './parser.js';

export interface SourcePosition {
    line: number;
    column: number;
}

export type HtmlAttributes = Record<string, string | boolean | void>;
export interface HtmlElement {
    type: 'element';
    tag?: string | false;
    location?: { start: SourcePosition; end: SourcePosition };
    attrs?: HtmlAttributes;
    content?: HtmlNode[];
}

export interface HtmlText {
    type: 'text';
    value: string;
}

/** The complete comment, including its delimiters. */
export interface HtmlComment {
    type: 'comment';
    value: string;
}

/** The complete declaration, preserving case and public/system identifiers. */
export interface HtmlDoctype {
    type: 'doctype';
    value: string;
}

export type HtmlNode = HtmlElement | HtmlText | HtmlComment | HtmlDoctype;
export type HtmlInput = string | HtmlNode[];

export type ProcessOptions = ParserOptions & RenderOptions & {
    parser?: typeof parser;
    skipParse?: boolean;
};

export interface ElementMatcher {
    type?: 'element';
    tag?: string | RegExp;
    attrs?: Record<string, string | RegExp | boolean>;
    content?: NodeMatcher[];
}
export interface ValueMatcher {
    type: 'text' | 'comment' | 'doctype';
    value?: string | RegExp;
}
export type NodeMatcher = string | RegExp | ElementMatcher | ValueMatcher;

export interface HtmlTree extends Array<HtmlNode> {
    options: ProcessOptions;
    messages: unknown[];
    parser: typeof parser;
    render: typeof render;
    walk(callback: (node: HtmlNode) => HtmlNode): HtmlTree;
    match: typeof match;
}

// Keep existing custom module type imports working.
export type PostHTMLNodeLike = HtmlNode;
export type PostHTMLTreeLike = HtmlTree;

type MaybeArray<T> = T | Array<T>;

export type HtmlnanoTemplateRule = {
    tag: string;
    attrs?: Record<string, string | boolean | void>;
};
export type MinifyHtmlTemplateOptions = boolean | HtmlnanoTemplateRule[];
export interface RemoveOptionalTagsOptions {
    /** Retain optional structural start tags while still removing eligible end tags when `false`. */
    removeStartTags?: boolean;
}
export type HtmlnanoMinifyCssOptions = {
    /** Experimentally recover some malformed declarations in stylesheets. */
    recoverSyntaxErrors?: boolean;
} | object;
export type HtmlnanoMinifyJsOptions = object;
export interface HtmlnanoMinifyJsonOptions {
    /** Exact, case-insensitive attribute names; supports any valid JSON value. */
    attributes?: string[];
    /** Detect JSON objects/arrays in data-* attributes and rewrite them when smaller. */
    autoDetect?: boolean;
}
export type HtmlnanoMinifySvgOptions = object;
export type HtmlnanoPurgeCssPattern = string | RegExp;
export type HtmlnanoPurgeCssExtractorResultDetailed = {
    attributes: {
        names: string[];
        values: string[];
    };
    classes: string[];
    ids: string[];
    tags: string[];
    undetermined: string[];
};
export type HtmlnanoPurgeCssExtractorResult = HtmlnanoPurgeCssExtractorResultDetailed | string[];
export type HtmlnanoPurgeCssDefaultExtractor = (content: string) => HtmlnanoPurgeCssExtractorResult;
export type HtmlnanoPurgeCssSourceMapOptions = {
    absolute?: boolean;
    annotation?: boolean | string;
    from?: string;
    inline?: boolean;
    prev?: boolean | object | string;
    sourcesContent?: boolean;
    to?: string;
};
export type HtmlnanoPurgeCssSafelist = HtmlnanoPurgeCssPattern[] | {
    standard?: HtmlnanoPurgeCssPattern[];
    deep?: HtmlnanoPurgeCssPattern[];
    greedy?: HtmlnanoPurgeCssPattern[];
    variables?: HtmlnanoPurgeCssPattern[];
    keyframes?: HtmlnanoPurgeCssPattern[];
};
export interface HtmlnanoPurgeCssOptions {
    tool: 'purgeCSS';
    defaultExtractor?: HtmlnanoPurgeCssDefaultExtractor;
    fontFace?: boolean;
    keyframes?: boolean;
    output?: string;
    rejected?: boolean;
    rejectedCss?: boolean;
    sourceMap?: boolean | HtmlnanoPurgeCssSourceMapOptions;
    stdin?: boolean;
    stdout?: boolean;
    variables?: boolean;
    safelist?: HtmlnanoPurgeCssSafelist;
    blocklist?: HtmlnanoPurgeCssPattern[];
    skippedContentGlobs?: string[];
    dynamicAttributes?: HtmlnanoPurgeCssPattern[];
}

export type SortAttributesOption = 'alphabetical' | 'frequency';

export interface HtmlnanoOptions {
    skipConfigLoading?: boolean;
    configPath?: string;
    skipInternalWarnings?: boolean;
    collapseAttributeWhitespace?: boolean | { style?: boolean };
    collapseBooleanAttributes?: {
        amphtml?: boolean;
    };
    collapseWhitespace?: 'conservative' | 'all' | 'aggressive';
    custom?: MaybeArray<CustomModule>;
    deduplicateAttributeValues?: boolean;
    minifyUrls?: URL | string | false;
    mergeStyles?: boolean;
    mergeScripts?: boolean;
    minifyCss?: HtmlnanoMinifyCssOptions | boolean;
    minifyHtmlTemplate?: MinifyHtmlTemplateOptions;
    minifyCharacterReferences?: boolean | {
        decodeAll?: boolean;
    };
    minifyConditionalComments?: boolean;
    minifyJs?: HtmlnanoMinifyJsOptions | boolean;
    minifyJson?: boolean | HtmlnanoMinifyJsonOptions;
    minifyAttributes?: boolean | {
        metaContent?: boolean;
        /** `'agressive'` is a deprecated alias for `'aggressive'`. */
        redundantWhitespaces?: 'safe' | 'aggressive' | 'agressive' | false;
    };
    minifySvg?: HtmlnanoMinifySvgOptions | boolean;
    normalizeAttributeValues?: boolean;
    normalizeDoctype?: boolean | 'html5';
    removeAttributeQuotes?: boolean | {
        force?: boolean;
    };
    removeComments?: boolean | RegExp | ((comment: string) => boolean) | string;
    removeEmptyAttributes?: boolean;
    removeEmptyElements?: boolean | {
        removeWithAttributes?: boolean | 'presentational' | string[];
    };
    removeRedundantAttributes?: boolean;
    removeXmlLeftovers?: boolean;
    removeOptionalTags?: boolean | RemoveOptionalTagsOptions;
    removeUnusedCss?: boolean
        | HtmlnanoPurgeCssOptions
        | {
            tool?: 'uncss';
            banner?: boolean;
            csspath?: string;
            htmlroot?: string;
            ignore?: (string | RegExp)[];
            inject?: string;
            jsdom?: object;
            media?: string[];
            report?: boolean;
            strictSSL?: boolean;
            timeout?: number;
            uncssrc?: string;
            userAgent?: string;
        };
    sortAttributes?: boolean | SortAttributesOption;
    sortAttributesWithLists?: boolean | SortAttributesOption;
}

export interface HtmlnanoPreset extends Omit<HtmlnanoOptions, 'skipConfigLoading' | 'configPath'> { }

export type HtmlnanoPredefinedPreset = 'safe' | 'ampSafe' | 'max';
export type HtmlnanoPredefinedPresets = Record<HtmlnanoPredefinedPreset, HtmlnanoPreset>;

export type HtmlnanoOptionsConfigFile = Omit<HtmlnanoOptions, 'skipConfigLoading' | 'configPath'> & {
    preset?: HtmlnanoPredefinedPreset;
};

export type CustomModule = (tree: HtmlTree, options: HtmlnanoOptions) => HtmlTree | Promise<HtmlTree>;
export type HtmlnanoModuleAttrsHandler = (attrs: HtmlAttributes, node: HtmlElement) => HtmlAttributes;
export type HtmlnanoModuleContentHandler = (content: Array<HtmlNode>, node: HtmlElement) => MaybeArray<HtmlNode>;
export type HtmlnanoModuleNodeHandler = (node: HtmlNode) => HtmlNode;

// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type -- match any functions deliberately
type OptionalOptions<T> = T extends boolean | string | Function | number | null | undefined
    ? T
    : T extends Array<infer Item>
        ? Array<Item>
        : T extends object
            ? Partial<T>
            : T;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- module options default to any
export type HtmlnanoModule<Options = any> = {
    onAttrs?: (options: Partial<HtmlnanoOptions>, moduleOptions: OptionalOptions<Options>) => HtmlnanoModuleAttrsHandler;
    onContent?: (options: Partial<HtmlnanoOptions>, moduleOptions: OptionalOptions<Options>) => HtmlnanoModuleContentHandler;
    onNode?: (options: Partial<HtmlnanoOptions>, moduleOptions: OptionalOptions<Options>) => HtmlnanoModuleNodeHandler;
    default?: (
        tree: HtmlTree,
        options: Partial<HtmlnanoOptions>,
        moduleOptions: OptionalOptions<Options>
    ) => HtmlTree | Promise<HtmlTree>;
};
