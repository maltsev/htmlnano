import { lookupAttributes, asciiLowercase } from '../names.js';
import { render } from '../render.js';
import { createChildContext } from '../context.js';
import type { InternalModule } from './index.js';
import { parser } from '../parser.js';
import { walkElements } from '../tree.js';
import type { HtmlAttributes, HtmlElementNode, HtmlnanoTemplateRule, MinifyHtmlTemplateOptions, HtmlNode } from '../types.js';
import { getTagName, hasOwn, normalizeMimeType } from '../helpers.js';
import { isDeclarativeShadowTemplate } from './helpers/isolatedScopes.js';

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

export const minifyHtmlTemplateModule: InternalModule<MinifyHtmlTemplateOptions> = (moduleOptions, parent, runTree) => ({
    async run(tree) {
        const rules = resolveTemplateRules(moduleOptions);
        if (!rules.length) {
            return;
        }

        async function minifyTemplate(node: HtmlElementNode, tag: string, isTextElement: boolean, inShadowRoot: boolean) {
            const child = createChildContext(parent, {
                minifyHtmlTemplate: false,
                // The earlier conditional pass already visited parsed children.
                ...(!isTextElement && { minifyConditionalComments: false }),
                // The child tree no longer contains its shadow root marker.
                ...(inShadowRoot && { removeUnusedCss: false })
            });
            const content = node.children;
            if (isTextElement) {
                const source = content.length === 1 && content[0].type === 'text'
                    ? content[0].value
                    : render(content, parent.renderOptions);
                const tree = await runTree(parser(source, child.parserOptions), child);
                const html = render(tree, child.renderOptions);
                if (!hasUnsafeTextContent(tag, html)) node.children = [{ type: 'raw', value: html }];
                return;
            }

            // Carry only styles repaired in this subtree into its recovery set.
            const recovered = parent.state.recoveredStyles;
            if (child.options.removeUnusedCss && recovered) {
                walkElements(content, (element) => {
                    if (recovered.has(element)) {
                        child.state.recoveredStyles ??= new WeakSet();
                        child.state.recoveredStyles.add(element);
                    }
                });
            }
            node.children = await runTree(content, child);
        }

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
                const attrs = lookupAttributes(node, true);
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

                promises.push(minifyTemplate(node, tag, isTextElement, nodeInShadowRoot));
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

        const attrs = Object.create(null) as HtmlAttributes;

        if (rule.attrs && typeof rule.attrs === 'object') {
            for (const [name, value] of Object.entries(rule.attrs)) {
                if (typeof name !== 'string' || !name.trim()) {
                    continue;
                }
                const key = asciiLowercase(name);
                if (!hasOwn(attrs, key)) attrs[key] = value;
            }
        }

        return {
            tag: asciiLowercase(rule.tag),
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

function normalizeAttrValue(attrName: string, value: HtmlAttributes[string]): HtmlAttributes[string] {
    if (typeof value !== 'string') {
        return value;
    }

    if (attrName === 'type') {
        return normalizeMimeType(value);
    }

    return value;
}
