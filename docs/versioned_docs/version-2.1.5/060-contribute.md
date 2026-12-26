---
custom_edit_url: null
---

# Contribute

Since the minifier is modular, it's very easy to add new modules:

1. Create a ES6-file inside `lib/modules/` with a function that does some minification. For example you can check [`src/_modules/example.ts`](https://github.com/maltsev/htmlnano/blob/2.1.5/src/_modules/example.ts).

2. Add the module's name into one of those [presets](https://github.com/maltsev/htmlnano/tree/2.1.5/src/presets). You can choose either `ampSafe`, `max`, or `safe`.

3. Create a JS-file inside `test/modules/` with some unit-tests.

4. Describe your module in the section "[Modules](https://github.com/maltsev/htmlnano/blob/2.1.5/docs/docs/050-modules.md)".

5. Send me a pull request.

Other types of contribution (bug fixes, documentation improves, etc) are also welcome!
Would like to contribute, but don't have any ideas what to do? Check out [our issues](https://github.com/maltsev/htmlnano/labels/help%20wanted).
