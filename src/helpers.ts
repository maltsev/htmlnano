import { asciiLowercase, getTagName, attributeKey } from './names';
import { walk } from './tree';
import type { HtmlComment, HtmlElementNode, HtmlNode, HtmlTree } from './types.js';

export { getTagName };

const ampBoilerplateAttributes = [
    'amp-boilerplate',
    'amp4ads-boilerplate',
    'amp4email-boilerplate'
];

const cssCdataStart = '<![CDATA[';
const cssCdataEnd = ']]>';

/**
 * `key in object` walks the prototype chain, so names like `__proto__`,
 * `constructor` or `toString` pass a naive "is this a known name" test against
 * any lookup object. Membership tests must therefore check own properties only.
 *
 * `Object.hasOwn` isn't used because the compilation target is ES2019.
 */
export function hasOwn(object: object, key: PropertyKey): boolean {
    return Object.prototype.hasOwnProperty.call(object, key);
}

/** Returning undefined leaves the original attribute untouched. */
export function transformStringAttributes(
    tree: HtmlTree,
    transform: (value: string, name: string, node: HtmlElementNode) => string | undefined
): void {
    walk(tree, (node) => {
        if (node.type !== 'element') return node;

        for (const [name, value] of Object.entries(node.attrs)) {
            if (typeof value !== 'string') continue;
            const replacement = transform(value, name, node);
            if (replacement !== undefined) node.attrs[name] = replacement;
        }
        return node;
    });
}

export function isAmpBoilerplate(node: HtmlElementNode) {
    for (const attr of ampBoilerplateAttributes) {
        if (hasOwn(node.attrs, attributeKey(node, attr))) {
            return true;
        }
    }
    return false;
}

export function isComment(node: HtmlNode | null | undefined): node is HtmlComment {
    return node?.type === 'comment';
}

export function isConditionalComment(content: string) {
    const clean = content.trim();
    return clean.startsWith('[if') || clean === '<![endif]';
}

// Text-only transforms would discard CDATA or serialized markup when replacing the element's content.
export function hasOpaqueChildren(node: HtmlElementNode): boolean {
    return node.children.some(child => child.type === 'cdata' || child.type === 'raw');
}

export function isStyleNode(node: HtmlElementNode) {
    return getTagName(node) === 'style' && !isAmpBoilerplate(node) && node.children.length > 0 && !hasOpaqueChildren(node);
}

export function extractCssFromStyleNode(node: HtmlElementNode) {
    return joinTextChildren(node, ' ');
}

export function stripCssCdata(css: string): { strippedCss: string; isCdataWrapped: boolean } {
    const trimmed = css.trim();
    if (!trimmed.startsWith(cssCdataStart) || !trimmed.endsWith(cssCdataEnd)) {
        return { strippedCss: css, isCdataWrapped: false };
    }

    const strippedCss = trimmed.slice(cssCdataStart.length, trimmed.length - cssCdataEnd.length);
    return { strippedCss, isCdataWrapped: true };
}

export function wrapCssCdata(css: string, isCdataWrapped: boolean): string {
    if (!isCdataWrapped) {
        return css;
    }
    return `${cssCdataStart}${css}${cssCdataEnd}`;
}

export function isCssStyleType(node: HtmlElementNode): boolean {
    const key = attributeKey(node, 'type');
    if (!hasOwn(node.attrs, key)) {
        return true;
    }

    const rawType = node.attrs[key];
    if (rawType === '') {
        return true;
    }

    if (typeof rawType !== 'string') {
        return false;
    }

    const normalizedType = rawType.trim().toLowerCase();
    return /^text\/css(?:$|\s*;)/.test(normalizedType);
}

export function normalizeMimeType(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) {
        return '';
    }
    const [mimeType] = trimmed.split(';');
    return mimeType.trim().toLowerCase();
}

// HTML GlobalEventHandlers, with the extensions from CSS animations/transitions,
// Pointer Events, Touch Events and Fullscreen. Unknown on* attributes are data.
// https://html.spec.whatwg.org/multipage/webappapis.html#globaleventhandlers
const globalEventHandlerAttributes = new Set([
    'onabort', 'onauxclick', 'onbeforeinput', 'onbeforematch', 'onbeforetoggle',
    'onblur', 'oncancel', 'oncanplay', 'oncanplaythrough', 'onchange', 'onclick',
    'onclose', 'oncommand', 'oncontextlost', 'oncontextmenu', 'oncontextrestored',
    'oncopy', 'oncuechange', 'oncut', 'ondblclick', 'ondrag', 'ondragend',
    'ondragenter', 'ondragleave', 'ondragover', 'ondragstart', 'ondrop',
    'ondurationchange', 'onemptied', 'onended', 'onerror', 'onfocus', 'onformdata',
    'oninput', 'oninvalid', 'onkeydown', 'onkeypress', 'onkeyup', 'onload',
    'onloadeddata', 'onloadedmetadata', 'onloadstart', 'onmousedown', 'onmouseenter',
    'onmouseleave', 'onmousemove', 'onmouseout', 'onmouseover', 'onmouseup',
    'onpaste', 'onpause', 'onplay', 'onplaying', 'onprogress', 'onratechange',
    'onreset', 'onresize', 'onscroll', 'onscrollend', 'onsecuritypolicyviolation',
    'onseeked', 'onseeking', 'onselect', 'onslotchange', 'onstalled', 'onsubmit',
    'onsuspend', 'ontimeupdate', 'ontoggle', 'onvolumechange', 'onwaiting', 'onwheel',
    'onwebkitanimationend', 'onwebkitanimationiteration', 'onwebkitanimationstart',
    'onwebkittransitionend', 'onanimationstart', 'onanimationiteration',
    'onanimationend', 'onanimationcancel', 'ontransitionrun', 'ontransitionstart',
    'ontransitionend', 'ontransitioncancel', 'ongotpointercapture', 'onlostpointercapture',
    'onpointerdown', 'onpointermove', 'onpointerrawupdate', 'onpointerup', 'onpointercancel',
    'onpointerover', 'onpointerout', 'onpointerenter', 'onpointerleave',
    'ontouchstart', 'ontouchend', 'ontouchmove', 'ontouchcancel',
    'onfullscreenchange', 'onfullscreenerror'
]);

const windowEventHandlerAttributes = new Set([
    'onafterprint', 'onbeforeprint', 'onbeforeunload', 'onhashchange', 'onlanguagechange',
    'onmessage', 'onmessageerror', 'onoffline', 'ononline', 'onpagehide', 'onpagereveal',
    'onpageshow', 'onpageswap', 'onpopstate', 'onrejectionhandled', 'onstorage',
    'onunhandledrejection', 'onunload'
]);

export function isEventHandler(attributeName: string, tagName?: string): boolean {
    return isEventHandlerName(asciiLowercase(attributeName), tagName && asciiLowercase(tagName));
}

export function isEventHandlerName(name: string, tagName?: string): boolean {
    return globalEventHandlerAttributes.has(name)
        || (windowEventHandlerAttributes.has(name)
            && (tagName === undefined || tagName === 'body' || tagName === 'frameset'));
}

export function extractTextContentFromNode(node: HtmlElementNode): string {
    return joinTextChildren(node, '');
}

function joinTextChildren(node: HtmlElementNode, separator: string): string {
    let content: string | undefined;
    for (const child of node.children) {
        if (child.type === 'text') {
            content = content === undefined ? child.value : content + separator + child.value;
        }
    }

    return content ?? '';
}

export async function optionalImport<Module = unknown, Default = Module>(moduleName: string, requestedBy?: string, skipInternalWarnings?: boolean) {
    try {
        const module = (await import(moduleName)) as Module & { default?: Default };
        return module.default || module;
    } catch (e) {
        // A dependency of an installed package can fail with the same error code.
        if (e instanceof Error && 'code' in e
            && (e.code === 'MODULE_NOT_FOUND' || e.code === 'ERR_MODULE_NOT_FOUND')
            && (e.message.startsWith(`Cannot find package '${moduleName}'`)
                || e.message.startsWith(`Cannot find module '${moduleName}'`))) {
            if (requestedBy && !skipInternalWarnings) {
                console.warn(`You have to install "${moduleName}" in order to use htmlnano's "${requestedBy}" module`);
            }
            return null;
        }
        throw e;
    }
}
