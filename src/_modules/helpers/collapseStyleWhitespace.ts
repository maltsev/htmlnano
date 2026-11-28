import { TokenType, mirrorVariantType, tokenize } from '@csstools/css-tokenizer';
import { DecodingMode, HtmlEntityDecoder } from 'entities/decode';

/** Maps CSS token offsets back to the HTML spelling of the attribute value. */
function decodeStyle(value: string) {
    if (!value.includes('&')) return { css: value, offsets: undefined };

    let reference = '';
    const decoder = new HtmlEntityDecoder((codePoint) => {
        reference += String.fromCodePoint(codePoint);
    });
    const offsets = [0];
    let css = '';
    for (let position = 0; position < value.length;) {
        const char = value[position];
        reference = char;
        let length = 1;
        if (char === '&') {
            decoder.startEntity(DecodingMode.Attribute);
            reference = '';
            const consumed = decoder.write(value, position + 1);
            length = (consumed === -1 ? decoder.end() : consumed) || 1;
            reference ||= '&';
        } else if (char === '\r') {
            // HTML normalizes literal line endings before decoding references.
            length = value[position + 1] === '\n' ? 2 : 1;
            reference = '\n';
        }
        position += length;
        css += reference;
        for (let i = 0; i < reference.length; i += 1) offsets.push(position);
    }
    return { css, offsets };
}

export function collapseStyleWhitespace(value: string): string {
    if (!/[\t\n\f\r&]| {2}|^ | $/.test(value)) return value;

    const { css, offsets } = decodeStyle(value);
    let malformed = false;
    const tokens = tokenize({ css }, {
        onParseError() {
            malformed = true;
        }
    });
    if (malformed) return value;

    let output = '';
    let end = 0;
    const closers: TokenType[] = [];
    let urlDepth = 0;
    let previous: TokenType | undefined;
    for (const [index, token] of tokens.entries()) {
        const [type, , start, last] = token;
        if (type === TokenType.BadString || type === TokenType.BadURL) return value;

        if (type === TokenType.Function) {
            closers.push(TokenType.CloseParen);
            // Unquoted URLs are single tokens. Quoted URLs may have whitespace
            // around the string and its modifiers that we also preserve.
            if (!urlDepth && /^url$/i.test(token[4].value)) urlDepth = closers.length;
        } else if (type === TokenType.OpenParen || type === TokenType.OpenSquare || type === TokenType.OpenCurly) {
            closers.push(mirrorVariantType(type)!);
        } else if (type === closers[closers.length - 1]) {
            if (urlDepth === closers.length) urlDepth = 0;
            closers.pop();
        } else if (type === TokenType.Whitespace && !urlDepth) {
            const atEnd = tokens[index + 1][0] === TokenType.EOF;
            // Retain the existing edge trim, while keeping one space if it is
            // the whole value of a declaration such as a blank custom property.
            const trim = index === 0 ? !atEnd : atEnd && previous !== TokenType.Colon;
            output += value.slice(end, offsets?.[start] ?? start) + (trim ? '' : ' ');
            end = offsets?.[last + 1] ?? last + 1;
        }
        if (type !== TokenType.Comment && type !== TokenType.Whitespace) previous = type;
    }
    return closers.length ? value : output + value.slice(end);
}
