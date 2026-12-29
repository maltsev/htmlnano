### minifyJs

Minifies inline JavaScript in `<script>` tags and event handlers such as `onclick` with [Terser](https://github.com/terser/terser).

```bash
npm install --save-dev terser
```

#### Script types and event handlers

- Classic scripts and `<script type="module">` are supported. For modules, htmlnano enables Terser's `module` option unless you set it explicitly.
- Scripts with `src` or `integrity` are skipped. JSON data blocks are handled separately by [minifyJson](./modules#minifyjson).
- Inline event handlers can contain `return` statements. htmlnano disables top-level mangling and compression for handlers to preserve their execution context.
- A syntax error leaves the affected script or handler unchanged. Invalid Terser options still fail the build.

#### Options

Pass [Terser options](https://github.com/terser/terser#api-reference) directly to `minifyJs`. For example, to keep variable names, disable mangling.

```js
await htmlnano.minify(html, { minifyJs: { mangle: false } });
```

#### Legal comments

The `safe` preset keeps license comments such as `/*! ... */`, `@license` and `@preserve`. The `ampSafe` preset skips JavaScript minification.

The `max` preset removes these comments. If you need to distribute license notices with your code, keep them with this override or ship them separately.

```js
await htmlnano.minify(html, {
    preset: htmlnano.presets.max,
    minifyJs: { format: { comments: 'some' } }
});
```

#### Example

Source:

```html
<script>
    // Show a greeting
    console.log("Hello!");
</script>
```

Minified:

```html
<script>console.log("Hello!");</script>
```
