import { render } from '../render.js';
import { createContext } from '../context.js';
import { processInput } from '../pipeline.js';
import { walkElements } from '../tree.js';
import type { HtmlAttributes, HtmlElementNode, HtmlnanoModule, HtmlnanoOptions, HtmlnanoTemplateRule, MinifyHtmlTemplateOptions, HtmlNode } from '../types.js';
import { getTagName, hasOwn, normalizeMimeType } from '../helpers';
import { isDeclarativeShadowTemplate } from './helpers/isolatedScopes';

const textElements = new Set([
    'script', 'style', 'textarea', 'title', 'xmp', 'iframe',
    'noembed', 'noframes', 'noscript', 'plaintext'
]);

export const defaultRules: HtmlnanoTemplateRule[] = [
    { tag: 'script', attrs: { type: 'text/html' } },
    { tag: 'script', attrs: { type: 'text/template' } },
    { tag: 'script', attrs: { type: 'text/x-template' } },
    { tag: 'script', attrs: { type: 'text/x-handlebars-template' } },
    { tag: 'script', attrs: { type: 'text/x-handlebars' } },
    { tag: 'script', attrs: { type: 'text/x-mustache-template' } },
    { tag: 'script', attrs: { type: 'text/x-underscore-template' } },
    { tag: 'script', attrs: { type: 'text/x-jsrender' } },
    { tag: 'script', attrs: { type: 'text/x-jquery-tmpl' } },
    { tag: 'script', attrs: { type: 'text/x-kendo-template' } },
    { tag: 'script', attrs: { type: 'text/ng-template' } },
    { tag: 'template' }
];

export const minifyHtmlTemplateModule: HtmlnanoModule<MinifyHtmlTemplateOptions> = (moduleOptions, { options, parserOptions, renderOptions, state }) => ({
    async run(tree) {
        const rules = resolveTemplateRules(moduleOptions);
        if (!rules.length) {
            return;
        }

        const innerOptions: HtmlnanoOptions = {
            ...options,
            minifyHtmlTemplate: false
        };
        // The inner pass receives the template contents without the shadow root marker.
        const shadowRootOptions = { ...innerOptions, removeUnusedCss: false };

        const promises: Promise<void>[] = [];
        let inPlaintext = false;

        function visit(nodes: HtmlNode[], minify = true, inShadowRoot = false): void {
            for (const node of nodes) {
                if (inPlaintext) return;
                if (node.type !== 'element') continue;
                const tag = getTagName(node);
                // Plaintext consumes the rest of the document, even beyond
                // the closing tag that the parser may put in its tree.
                if (tag === 'plaintext') {
                    inPlaintext = true;
                    return;
                }

                const nodeInShadowRoot = inShadowRoot || isDeclarativeShadowTemplate(node);
                const attrs = normalizeNodeAttrs(node);
                if (!minify || !matchesTemplateRule(node, attrs, rules)) {
                    if (!textElements.has(tag)) {
                        visit(node.children, minify, nodeInShadowRoot);
                    }
                    continue;
                }

                const content = node.children;
                const isTextElement = textElements.has(tag);
                // Scan native template subtrees for plaintext without scheduling
                // their nested templates for a second, concurrent inner run.
                if (!isTextElement) visit(content, false);
                if (isTextElement && content.some(child => child.type === 'raw')) continue;

                if (hasOwn(attrs, 'integrity')) {
                    continue;
                }

                if (tag === 'script' && hasOwn(attrs, 'src')) {
                    continue;
                }

                if (!content.some(child => child.type !== 'text' || child.value.trim().length > 0)) {
                    continue;
                }

                const templateOptions = nodeInShadowRoot ? shadowRootOptions : innerOptions;
                const input = isTextElement ? render(content, renderOptions) : content;
                const context = createContext(templateOptions, { ...parserOptions, ...renderOptions });
                // Native templates reuse nodes already repaired by the outer CSS pass.
                // Carry only those nodes into the template's own recovery set.
                if (!isTextElement && templateOptions.removeUnusedCss && state.recoveredStyles) {
                    walkElements(content, (element) => {
                        if (state.recoveredStyles?.has(element)) {
                            context.state.recoveredStyles ??= new WeakSet();
                            context.state.recoveredStyles.add(element);
                        }
                    });
                }
                const promise = processInput(input, context)
                    .then((result) => {
                        if (isTextElement && hasUnsafeTextContent(tag, result.html)) {
                            return;
                        }
                        // Keep parsed HTML as nodes so later content handlers do
                        // not interpret serialized attribute values as text.
                        node.children = isTextElement
                            ? [{ type: 'raw', value: result.html }]
                            : result.tree;
                    });

                promises.push(promise);
            }
        }

        visit(tree);

        await Promise.all(promises);
    }
});

function hasUnsafeTextContent(tag: string, html: string): boolean {
    // Text-only elements ignore HTML attribute quotes. Decoding a reference
    // there can close the container. The tag comes from textElements, whose
    // names contain no regular expression metacharacters.
    if (new RegExp(`</${tag}(?=[\\t\\n\\f\\r />])`, 'i').test(html)) {
        return true;
    }
    // Script data can also enter the double-escaped state and swallow its
    // closing tag, along with the following document content.
    return tag === 'script' && /<!--[\s\S]*<script(?=[\t\n\f\r />])/i.test(html);
}

function resolveTemplateRules(moduleOptions: MinifyHtmlTemplateOptions | undefined): HtmlnanoTemplateRule[] {
    if (!moduleOptions || moduleOptions === true) {
        return normalizeRules(defaultRules);
    }

    if (Array.isArray(moduleOptions)) {
        return normalizeRules(moduleOptions);
    }

    return normalizeRules(defaultRules);
}

function normalizeRules(rules: HtmlnanoTemplateRule[]): HtmlnanoTemplateRule[] {
    const normalized: HtmlnanoTemplateRule[] = [];

    for (const rule of rules) {
        const resolved = normalizeRule(rule);
        if (resolved) {
            normalized.push(resolved);
        }
    }

    return normalized;
}

function normalizeRule(rule: HtmlnanoTemplateRule): HtmlnanoTemplateRule | null {
    if (rule && typeof rule === 'object') {
        if (typeof rule.tag !== 'string' || !rule.tag.trim()) {
            return null;
        }

        const attrs: HtmlAttributes = {};

        if (rule.attrs && typeof rule.attrs === 'object') {
            for (const [name, value] of Object.entries(rule.attrs)) {
                if (typeof name !== 'string' || !name.trim()) {
                    continue;
                }
                attrs[name.toLowerCase()] = value;
            }
        }

        return {
            tag: rule.tag.toLowerCase(),
            attrs: Object.keys(attrs).length ? attrs : undefined
        };
    }

    return null;
}

function matchesTemplateRule(node: HtmlElementNode, attrs: HtmlAttributes, rules: HtmlnanoTemplateRule[]): boolean {
    const tag = getTagName(node);
    if (!tag) {
        return false;
    }

    for (const rule of rules) {
        if (tag !== rule.tag) {
            continue;
        }

        if (!rule.attrs) {
            return true;
        }

        let match = true;

        for (const [attrName, ruleValue] of Object.entries(rule.attrs)) {
            if (!hasOwn(attrs, attrName)) {
                match = false;
                break;
            }

            if (ruleValue === true) {
                continue;
            }

            const nodeValue = normalizeAttrValue(attrName, attrs[attrName]);
            const normalizedRuleValue = normalizeAttrValue(attrName, ruleValue);
            if (nodeValue !== normalizedRuleValue) {
                match = false;
                break;
            }
        }

        if (match) {
            return true;
        }
    }

    return false;
}

function normalizeNodeAttrs(node: HtmlElementNode): HtmlAttributes {
    const normalized: HtmlAttributes = {};
    for (const [key, value] of Object.entries(node.attrs)) {
        normalized[key.toLowerCase()] = value;
    }

    return normalized;
}

function normalizeAttrValue(attrName: string, value: HtmlAttributes[string]): HtmlAttributes[string] {
    if (typeof value !== 'string') {
        return value;
    }

    if (attrName === 'type') {
        return normalizeMimeType(value);
    }

    return value;
}
