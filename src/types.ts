import type { RenderOptions } from './render.js';
import type { ParserOptions } from './parser.js';

export interface SourcePosition {
    line: number;
    column: number;
}

/** Attribute strings contain source references without surrounding delimiters. */
export type HtmlAttributes = Record<string, string | true>;

export type Namespace = 'html' | 'svg' | 'math' | 'xml';

export interface HtmlElement {
    /** Omitted for HTML. Recomputed when preparing a tree for minification. */
    namespace?: Namespace;
    type: 'element';
    tag: string;
    serialization?: {
        omitStartTag?: boolean;
        omitEndTag?: boolean;
        selfClosing?: boolean;
    };
    location?: { start: SourcePosition; end: SourcePosition };
    attrs: HtmlAttributes;
    children: HtmlNode[];
}

export type HtmlElementNode = HtmlElement;

/** Serialized markup, opaque to text transforms. */
export interface HtmlRaw {
    type: 'raw';
    value: string;
}

/** Source text in the parent element’s tokenizer context, rendered verbatim. */
export interface HtmlText {
    type: 'text';
    value: string;
}

/** Comment body without delimiters. */
export interface HtmlComment {
    type: 'comment';
    value: string;
}

/** The complete declaration, preserving case and public/system identifiers. */
export interface HtmlDoctype {
    type: 'doctype';
    value: string;
}

/** A complete CDATA section, including its delimiters. */
export interface HtmlCdata {
    type: 'cdata';
    value: string;
}

export type HtmlNode = HtmlElementNode | HtmlRaw | HtmlText | HtmlComment | HtmlDoctype | HtmlCdata;

export type ProcessOptions = ParserOptions & RenderOptions;

export type WalkCallback<T extends HtmlNode = HtmlNode> = (
    node: T,
    parent: HtmlElementNode | null
) => void | HtmlNode | HtmlNode[] | null | 'skip' | 'stop';

export type HtmlTree = HtmlNode[];

export interface ProcessingContext {
    readonly options: HtmlnanoOptions;
    readonly parserOptions: ParserOptions;
    readonly renderOptions: RenderOptions;
    readonly state: {
        recoveredStyles?: WeakSet<HtmlElementNode>;
    };
}

type MaybeArray<T> = T | Array<T>;

export type HtmlnanoTemplateRule = {
    tag: string;
    attrs?: HtmlAttributes;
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

export interface HtmlnanoControls {
    preset?: HtmlnanoPreset;
    processOptions?: ProcessOptions;
    skipConfigLoading?: boolean;
    configPath?: string;
    skipInternalWarnings?: boolean;
    removeAttributeQuotes?: boolean | {
        force?: boolean;
    };
}

export interface HtmlnanoOptions extends HtmlnanoControls {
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
        /** Decode references beyond the conservative typographic allowlist. */
        decodeAll?: boolean;
    };
    minifyConditionalComments?: boolean;
    minifyJs?: HtmlnanoMinifyJsOptions | boolean;
    minifyJson?: boolean | HtmlnanoMinifyJsonOptions;
    minifyAttributes?: boolean | {
        metaContent?: boolean;
        redundantWhitespaces?: 'safe' | 'aggressive' | false;
    };
    minifySvg?: HtmlnanoMinifySvgOptions | boolean;
    normalizeAttributeValues?: boolean;
    normalizeDoctype?: boolean | 'html5';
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

export interface HtmlnanoPreset extends Omit<HtmlnanoOptions, 'skipConfigLoading' | 'configPath' | 'preset'> { }

export type HtmlnanoPredefinedPreset = 'safe' | 'ampSafe' | 'max';
export type HtmlnanoPredefinedPresets = Record<HtmlnanoPredefinedPreset, HtmlnanoPreset>;

export type HtmlnanoOptionsConfigFile = HtmlnanoPreset & {
    preset?: HtmlnanoPredefinedPreset;
};

type TreeResult = void | HtmlTree;

export type CustomModule = (tree: HtmlTree, options: HtmlnanoOptions, context: ProcessingContext) => TreeResult | Promise<TreeResult>;

export interface ModuleInstance {
    /** Mutate the tree in place or supply a replacement for subsequent passes. */
    run?: (tree: HtmlTree) => TreeResult | Promise<TreeResult>;
    /** Run after all shared visitors have seen the final tree. */
    finalize?: (tree: HtmlTree) => void | Promise<void>;
    /** Synchronous, in-place work during the shared pre-order traversal. */
    visit?: (element: HtmlElement) => undefined;
}

export type HtmlnanoModule<Options = boolean> = (settings: Options, context: ProcessingContext) => ModuleInstance;
