# Migrating from v2 to v3

```bash
npm install htmlnano@3
```

Existing `htmlnano.process(html, options)` calls still work. Check the following when upgrading to the latest v3 release.

## Optional dependencies

- **SVG** — Upgrade to `svgo@4`. Its default preset now preserves `viewBox` and `<title>`. If you customize `minifySvg.plugins`, review the [SVGO migration guide](https://svgo.dev/docs/migrations/migration-from-v3-to-v4/).
- **Unused CSS** — Since v3.2, `removeUnusedCss` defaults to PurgeCSS. Install `purgecss@9` (v8 also works) and replace any uncss-specific options. Check that styles for dynamically added classes survive minification.
- **JavaScript** — If you use `minifyJs`, use `terser@^5.21.0`.

## Configuration

v3 merges [config files](/config) with options passed in code. Explicit options win. To ignore config files, pass `skipConfigLoading: true`.

If you call `loadConfig` directly, replace `loadConfig(options, preset, path)` with `loadConfig({ ...options, configPath: path }, preset)`.

## Output

Review HTML snapshots. Since v3.6, `safe` and `ampSafe` can omit attribute quotes and optional end tags and normalize HTML5 doctypes. To keep the previous settings, pass `{ removeAttributeQuotes: false, removeOptionalTags: false, normalizeDoctype: false }`.

If you use `max`, check whether you need to retain JavaScript license comments. The preset removes them by default since v3.5.
