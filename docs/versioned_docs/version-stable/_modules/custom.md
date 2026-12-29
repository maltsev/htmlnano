### custom

Use a function or an array of functions to make changes that the built-in modules don't cover. For example, remove test IDs before publishing a page.

```js
import { minify, walkElements } from 'htmlnano';

const output = await minify(html, {
    custom(tree) {
        walkElements(tree, element => {
            delete element.attrs['data-testid'];
        });
    }
});
```

Each function receives the HTML tree and the resolved module options. Use `walkElements` to visit elements or `walk` to include text and comments. A callback can edit a node in place, return `null` to remove it or return `'skip'` to leave its children untouched.

Custom functions run in the order you provide them. They can modify the tree in place or return a replacement tree. htmlnano waits for each async function to finish and propagates errors to the caller of `minify()`.
