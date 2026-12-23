import type { RenderOptions } from './render.js';
import type { ParserOptions } from './parser.js';

export interface SourcePosition {
    line: number;
    column: number;
}

export type HtmlAttributes = Record<string, string | true>;

export interface HtmlElement {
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
export type HtmlInput = string | HtmlNode[];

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
        protectedNodes?: WeakMap<object, 'content' | 'all'>;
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

export type CustomModule = (tree: HtmlTree, options: HtmlnanoOptions, context: ProcessingContext) => HtmlTree | Promise<HtmlTree>;
export type HtmlnanoModuleAttrsHandler = (attrs: HtmlAttributes, node: HtmlElementNode) => HtmlAttributes;
export type HtmlnanoModuleContentHandler = (content: Array<HtmlNode>, node: HtmlElementNode) => MaybeArray<HtmlNode>;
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
    onAttrs?: (context: ProcessingContext, moduleOptions: OptionalOptions<Options>) => HtmlnanoModuleAttrsHandler;
    onContent?: (context: ProcessingContext, moduleOptions: OptionalOptions<Options>) => HtmlnanoModuleContentHandler;
    onNode?: (context: ProcessingContext, moduleOptions: OptionalOptions<Options>) => HtmlnanoModuleNodeHandler;
    onTree?: (
        tree: HtmlTree,
        context: ProcessingContext,
        moduleOptions: OptionalOptions<Options>
    ) => HtmlTree | Promise<HtmlTree>;
};
