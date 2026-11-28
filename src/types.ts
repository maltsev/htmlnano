import type PostHTML from 'posthtml';

export type PostHTMLNodeLike = PostHTML.Node | string;

export type PostHTMLTreeLike = [PostHTMLNodeLike] & PostHTML.NodeAPI & {
    options?: {
        xmlMode?: boolean;
        decodeEntities?: boolean;
        quoteAllAttributes?: boolean | undefined;
        quoteStyle?: 0 | 1 | 2 | undefined;
        replaceQuote?: boolean | undefined;
        closingSingleTag?: 'tag' | 'slash' | 'default' | 'closeAs' | undefined;
        render?: PostHTML.Options['render'];
        singleTags?: Array<string | RegExp>;
    } | undefined;

    render(): string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- posthtml render options are untyped
    render(node: PostHTMLNodeLike | PostHTMLTreeLike, renderOptions?: any): string;
};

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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom options depend on consumer
    custom?: MaybeArray<(tree: PostHTMLTreeLike, options?: any) => (PostHTML.Node | PostHTMLTreeLike)>;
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

export type HtmlnanoModuleAttrsHandler = (attrs: Record<string, string | boolean | void>, node: PostHTML.Node) => Record<string, string | boolean | void>;
export type HtmlnanoModuleContentHandler = (content: Array<PostHTMLNodeLike>, node: PostHTML.Node) => MaybeArray<PostHTMLNodeLike>;
export type HtmlnanoModuleNodeHandler = (node: PostHTMLNodeLike) => PostHTML.Node | string;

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
        tree: PostHTMLTreeLike,
        options: Partial<HtmlnanoOptions>,
        moduleOptions: OptionalOptions<Options>
    ) => PostHTMLTreeLike | Promise<PostHTMLTreeLike>;
};
