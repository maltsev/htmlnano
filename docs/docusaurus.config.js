const { readdirSync } = require('node:fs');
const path = require('node:path');
const { themes: prismThemes } = require('prism-react-renderer');
const { version } = require('../package.json');
const versions = require('./versions.json');
const lightCodeTheme = prismThemes.github;
const darkCodeTheme = prismThemes.dracula;

async function sidebarItemsGenerator(args) {
    const items = await args.defaultSidebarItemsGenerator(args);
    if (args.item.dirName !== '.') {
        return items;
    }

    const isNext = args.version.versionName === 'current';
    const releasedMajor = Number.parseInt(version, 10);
    const guides = readdirSync(path.join(__dirname, 'src/pages/migration'))
        .filter(file => {
            const match = /^v\d+-to-v(\d+)\.md$/.exec(file);
            return match && (isNext || Number(match[1]) <= releasedMajor);
        })
        .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
        .map(file => {
            const slug = path.basename(file, '.md');
            return { type: 'link', label: slug.replace('-to-', ' → '), href: `/migration/${slug}` };
        });

    return [...items, { type: 'category', label: 'Migration guides', collapsed: false, items: guides }];
}

/** @type {import('@docusaurus/types').Config} */
module.exports = {
    title: 'htmlnano',
    tagline: 'Modular HTML minifier',
    url: 'https://htmlnano.netlify.app',
    favicon: 'logo.png',
    baseUrl: '/',
    onBrokenLinks: 'throw',
    markdown: {
        hooks: {
            onBrokenMarkdownLinks: 'warn'
        }
    },
    organizationName: 'maltsev',
    projectName: 'htmlnano',
    trailingSlash: false,
    plugins: ['docusaurus-plugin-goatcounter', require.resolve('./plugins/module-docs/index.mjs')],
    themeConfig: {
        image: 'logo.png',
        navbar: {
            title: 'htmlnano',
            logo: {
                alt: 'htmlnano logo',
                src: 'logo.png'
            },
            items: [
                {
                    type: 'docsVersionDropdown',
                    versions: [...versions, 'current'],
                    position: 'right',
                    dropdownActiveClassDisabled: true
                },
                {
                    href: 'https://github.com/maltsev/htmlnano',
                    label: 'GitHub',
                    position: 'right'
                }
            ]
        },
        prism: {
            theme: lightCodeTheme,
            darkTheme: darkCodeTheme
        },
        goatcounter: {
            code: 'htmlnano'
        }
    },
    presets: [
        [
            '@docusaurus/preset-classic',
            {
                docs: {
                    sidebarPath: require.resolve('./sidebars.js'),
                    sidebarItemsGenerator,
                    routeBasePath: '/',
                    editUrl: 'https://github.com/maltsev/htmlnano/edit/master/docs/',
                    editCurrentVersion: true,
                    versions: {
                        stable: {
                            label: version
                        },
                        '3.8.0': {
                            label: '3.8.0 (legacy)',
                            banner: 'unmaintained'
                        },
                        '2.1.5': {
                            label: '2.1.5 (legacy)',
                            banner: 'unmaintained'
                        }
                    }
                }
            }
        ]
    ]
};

const algoliaConfig = {
    appId: process.env.ALGOLIA_APP_ID,
    apiKey: process.env.ALGOLIA_API_KEY,
    indexName: 'htmlnano',
    contextualSearch: true
};

if (algoliaConfig.apiKey) {
    module.exports.themeConfig.algolia = algoliaConfig;
}
