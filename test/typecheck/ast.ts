import { parser, render, walk, walkElements } from '../../dist/index.mjs';
import type { HtmlElement, HtmlNode, CustomModule } from '../../dist/index.mjs';

const element: HtmlElement = { type: 'element', tag: 'p', attrs: { hidden: true }, children: parser('x') };
const nodes: HtmlNode[] = [element, { type: 'raw', value: '<svg/>' }, { type: 'comment', value: 'x' }];
render(element);
render(nodes);
walk(nodes, (node) => {
    if (node.type === 'text') node.value = node.value.trim();
});
walkElements(nodes, (node, parent) => {
    if (parent?.tag === 'template') return 'skip';
    if (node.tag === 'plaintext') return 'stop';
    delete node.attrs.hidden;
    return;
});

export const transform: CustomModule = (tree, options, context) => {
    context.renderOptions.quoteAllAttributes = !options.removeAttributeQuotes;
    walk(tree, (node) => {
        if (node.type === 'element') {
            delete node.attrs.hidden;
            node.children.push({ type: 'text', value: '!' });
        }
        return node;
    });
    return tree;
};

// @ts-expect-error Elements require a tag.
render({ type: 'element', attrs: {}, children: [] });
// @ts-expect-error Native elements have string tags.
element.tag = false;
// @ts-expect-error Missing attributes must be deleted.
element.attrs.id = undefined;
// @ts-expect-error Only true denotes a valueless attribute.
element.attrs.hidden = false;
// @ts-expect-error Numeric attributes must be strings.
element.attrs.size = 2;
// @ts-expect-error Children are always nodes.
element.children.push('text');
// @ts-expect-error No implicit elements.
render({ tag: 'p' });
// @ts-expect-error No missing input.
render();
// @ts-expect-error No scalar input.
render('text');
// @ts-expect-error Node lists are flat.
render([nodes]);
