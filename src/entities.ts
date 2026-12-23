import { decodeHTMLAttribute } from 'entities';

/** Read one layer of HTML attribute source, normalizing line endings before references. */
export function decodeAttribute(value: string): string {
    return decodeHTMLAttribute(value.replace(/\r\n?/g, '\n'));
}

/** Store a semantic HTML attribute value. The renderer handles the chosen delimiter. */
export function encodeAttribute(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/\r/g, '&#13;');
}
