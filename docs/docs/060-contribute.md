# Contribute

Bug reports, fixes and documentation improvements are welcome. See the [issues marked help wanted](https://github.com/maltsev/htmlnano/labels/help%20wanted) for ideas.

## Add a module

1. Use `src/_modules/example.ts` as a starting point. Keep the module focused on one task.
2. Declare the option in `src/types.ts` and register the module in `src/_modules/index.ts`.
   Use `run` for a whole-document pass, `visit` for synchronous changes to individual elements and `finalize` for changes that depend on the completed element traversal.
3. If the module should run by default in a preset, update that preset in `src/presets/`.
4. Add tests in `test/modules/`.
5. Document the option in `docs/docs/_modules/` and include it in `docs/docs/050-modules.md`.
6. Run `npm test` before opening a pull request.
