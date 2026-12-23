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

When using `tree.walk`, return the node to keep it, `null` to delete its entire
subtree, or `node.children` to unwrap an element. The walker visits the
unwrapped children in document order.

```js
function custom(tree) {
    return tree.walk(node => {
        if (node.type !== 'element') return node;
        if (node.tag === 'span') return node.children;
        if (node.tag === 'script') return null;
        return node;
    });
}
```
