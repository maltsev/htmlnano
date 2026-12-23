import * as htmlnano from '../dist/index.mjs';

export function checkOutput(source, output) {
    if (!output.trim()) throw new Error('Empty output');
    const inputBytes = Buffer.byteLength(source);
    const outputBytes = Buffer.byteLength(output);
    if (outputBytes < inputBytes * 0.2) {
        throw new Error(`Output below 20% of input (${inputBytes} -> ${outputBytes} bytes)`);
    }
    return `${(100 * outputBytes / inputBytes).toFixed(1)}% of input`;
}

if (import.meta.main) {
    const source = await new Response(process.stdin).text();
    const { html } = await htmlnano.process(source, { skipConfigLoading: true });
    console.log(checkOutput(source, html));
}
