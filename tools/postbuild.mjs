import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(here, '..');
const buildRoot = join(projectRoot, 'cocos-probe', 'build', 'web-mobile');
const indexFile = join(buildRoot, 'index.html');
const faviconSource = join(projectRoot, 'bid-assets', 'favicon.svg');
const faviconTarget = join(buildRoot, 'favicon.svg');

if (!existsSync(indexFile)) {
    console.error(`Build output missing: ${indexFile}`);
    process.exit(1);
}
copyFileSync(faviconSource, faviconTarget);
let html = readFileSync(indexFile, 'utf8');
html = html.replace(/<title>[\s\S]*?<\/title>/, '<title>Borrowed Light · Cocos Creator 3.8.8 probe</title>');
if (!html.includes('rel="icon"')) {
    html = html.replace('</head>', '  <link rel="icon" type="image/svg+xml" href="./favicon.svg">\n</head>');
}
writeFileSync(indexFile, html, 'utf8');
console.log(`postbuild: favicon and title applied to ${indexFile}`);
