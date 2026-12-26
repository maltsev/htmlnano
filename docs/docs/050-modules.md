# Modules

Each [preset](./presets) enables a set of modules and supplies their default options.
To customize a module, use its name as a key in your [config file](./config) or in the options passed to `minify()`.

Most modules accept `true` to enable their default behavior and `false` to disable them.
Others take a mode or an options object. For example, this configuration keeps HTML comments,
removes optional tags and protects the `is-active` class from unused CSS removal.

```json
{
    "removeComments": false,
    "removeOptionalTags": true,
    "removeUnusedCss": {
        "tool": "purgeCSS",
        "safelist": ["is-active"]
    }
}
```

htmlnano runs modules in a fixed order, regardless of how you order the options.
Some optimizations interact. For example, removing whitespace between elements can allow [removeOptionalTags](./modules#removeoptionaltags) to omit more tags.

Most examples isolate a single module so you can see its effect. A full preset may make additional changes. The JavaScript examples below use `import * as htmlnano from 'htmlnano'`.

## Attributes

<!-- include: ./_modules/normalizeAttributeValues.md -->

<!-- include: ./_modules/removeEmptyAttributes.md -->

<!-- include: ./_modules/collapseAttributeWhitespace.md -->

<!-- include: ./_modules/removeRedundantAttributes.md -->

<!-- include: ./_modules/removeXmlLeftovers.md -->

<!-- include: ./_modules/collapseBooleanAttributes.md -->

<!-- include: ./_modules/deduplicateAttributeValues.md -->

<!-- include: ./_modules/minifyAttributes.md -->

<!-- include: ./_modules/minifyUrls.md -->

<!-- include: ./_modules/sortAttributes.md -->

<!-- include: ./_modules/sortAttributesWithLists.md -->

## HTML Content

<!-- include: ./_modules/collapseWhitespace.md -->

<!-- include: ./_modules/minifyCharacterReferences.md -->

<!-- include: ./_modules/removeComments.md -->

<!-- include: ./_modules/removeEmptyElements.md -->

<!-- include: ./_modules/minifyConditionalComments.md -->

<!-- include: ./_modules/removeOptionalTags.md -->

<!-- include: ./_modules/normalizeDoctype.md -->

<!-- include: ./_modules/removeAttributeQuotes.md -->

## `<style>`, `<script>` and `<svg>` Tags
<!-- include: ./_modules/mergeStyles.md -->

<!-- include: ./_modules/mergeScripts.md -->

<!-- include: ./_modules/minifyCss.md -->

<!-- include: ./_modules/minifyJs.md -->

<!-- include: ./_modules/minifyJson.md -->

<!-- include: ./_modules/minifyHtmlTemplate.md -->

<!-- include: ./_modules/minifySvg.md -->

<!-- include: ./_modules/removeUnusedCss.md -->

## Miscellaneous

<!-- include: ./_modules/custom.md -->
