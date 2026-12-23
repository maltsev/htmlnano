### custom

It's also possible to pass custom modules in the minifier.
As a function:

```js
const options = {
    custom: function (tree, options) {
        // Some minification
        return tree;
    }
};
```

Or as a list of functions:

```js
const options = {
    custom: [
        function (tree, options) {
            // Some minification
            return tree;
        },

        function (tree, options) {
            // Some other minification
            return tree;
        }
    ]
};
```

Your custom module receives htmlnano’s options as its second argument.

Custom functions may be asynchronous. If a custom function returns a `Promise`, htmlnano awaits it before running the next custom function:

```js
const options = {
    custom: async function (tree, options) {
        await someAsyncMinification(tree);
        return tree;
    }
};
```

Errors thrown (or rejected promises) from a custom function propagate to the caller of `htmlnano.process()` and are not swallowed.

Use `walk` to visit all nodes in document order or `walkElements` to visit
only elements. Both functions modify the supplied array in place. The callback
receives the current node and its parent element, which is `null` at the root.

- Return nothing to keep the node and visit its children. You can edit the node in place.
- Return `null` to remove the entire subtree.
- Return `'skip'` to keep the node and skip its children, or `'stop'` to end the entire walk.
- Return a single node to replace the current one. The walker visits the replacement’s children without calling the callback again on the replacement itself.
- Return an array to visit each inserted node in order. For example, return `node.children` to unwrap an element.

```js
import { walkElements } from 'htmlnano';

function custom(tree) {
    walkElements(tree, (node, parent) => {
        if (node.tag === 'template') return 'skip';
        if (node.tag === 'span' && parent?.tag === 'p') return node.children;
        if (node.tag === 'script') return null;
    });
    return tree;
}
```

The existing `tree.walk(callback)` method follows the same rules as `walk` and returns the tree.
