# Website

This website is built using [Docusaurus 3](https://docusaurus.io/), a modern static website generator.

## Installation

```console
npm install
```

## Local Development

```console
npm start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

## Migration guides

Add a page such as `src/pages/migration/v3-to-v4.md` and link to it from the v3 introduction when archiving v3.
Next lists all guides automatically, newest first. Stable and archived sidebars include a guide once the major version it targets is released in the root `package.json`.

## Changelog

Edit the repository's [CHANGELOG.md](../CHANGELOG.md) to update all changelog pages.
The docs loader expands `<!-- changelog -->` in each `080-changelog.md` at build time.
Next shows the full file. Stable starts at the version in the root `package.json`,
and archived docs start at the release named by their `version-*` directory.
Keep releases newest first with headings like `## [3.8.0] - 2026-12-13`.

## Build

```console
npm build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.
