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

Functions run in the order you provide them. You can edit the tree in place or return a new one. htmlnano waits for async functions to finish.
