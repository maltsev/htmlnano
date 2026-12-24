// Include legacy void elements still handled specially by HTML parsers.
export const voidElements: ReadonlySet<string> = new Set([
    'area', 'base', 'basefont', 'bgsound', 'br', 'col', 'embed', 'frame', 'hr',
    'img', 'input', 'keygen', 'link', 'meta', 'param', 'source', 'track', 'wbr'
]);

// htmlparser2 already tokenizes script, style, title and textarea as text.
export const literalContent: ReadonlySet<string> = new Set(['iframe', 'xmp', 'noembed', 'noframes']);

// Noscript also contains literal text when scripting is enabled.
// Handle plaintext separately because it consumes the rest of the document.
export const textElements: ReadonlySet<string> = new Set([
    'script', 'style', 'textarea', 'title', 'noscript', ...literalContent
]);
