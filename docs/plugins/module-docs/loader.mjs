import { readFileSync } from 'node:fs';
import path from 'node:path';

export default function moduleDocsLoader(source) {
    if (source.includes('<!-- changelog -->')) {
        return source.replace('<!-- changelog -->', () => readChangelog(this));
    }

    return source.replace(
        /^<!-- include: (.+?) -->\r?\n?/gm,
        (_match, relativePath) => {
            const filePath = path.resolve(path.dirname(this.resourcePath), relativePath);
            // Let webpack rebuild the parent page when a partial changes.
            this.addDependency(filePath);
            return readFileSync(filePath, 'utf8').trimEnd() + '\n';
        }
    );
}

function readChangelog(loader) {
    const file = path.resolve(loader.rootContext, '../CHANGELOG.md');
    loader.addDependency(file);
    const markdown = readFileSync(file, 'utf8').replace(/^# .*\r?\n/, '');
    const directory = path.basename(path.dirname(loader.resourcePath));
    if (directory === 'docs') {
        return markdown;
    }

    let version = directory.slice('version-'.length);
    if (version === 'stable') {
        const manifest = path.resolve(loader.rootContext, '../package.json');
        loader.addDependency(manifest);
        version = JSON.parse(readFileSync(manifest, 'utf8')).version;
    }

    const start = markdown.indexOf(`\n## [${version}]`);
    if (start === -1) {
        throw new Error(`Missing release ${version} in CHANGELOG.md`);
    }

    // Keep the introduction and all reference definitions below the oldest release.
    return markdown.slice(0, markdown.indexOf('\n## ')) + markdown.slice(start);
}
