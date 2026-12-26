# Modules

Each module controls one part of minification. Pass its name as an option to `minify()` or add it to your [config file](./config). Use `false` to turn a module off.

This configuration keeps comments and removes optional start and end tags.

```json
{
    "removeComments": false,
    "removeOptionalTags": true
}
```

The order of options in your config doesn't affect the result. The JavaScript examples below use `import * as htmlnano from 'htmlnano'`.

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
