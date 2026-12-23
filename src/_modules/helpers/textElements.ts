// Markup here is literal text, including noscript when scripting is enabled.
// Handle plaintext separately because it consumes the rest of the document.
export const textElements: ReadonlySet<string> = new Set([
    'script', 'style', 'textarea', 'title', 'xmp', 'iframe',
    'noembed', 'noframes', 'noscript'
]);
