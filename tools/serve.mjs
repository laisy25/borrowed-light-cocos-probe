import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { startStaticServer } from './server-lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(here, '..');
const root = process.argv[2] ? resolve(process.argv[2]) : join(projectRoot, 'cocos-probe', 'build', 'web-mobile');
const requestedPort = Number(process.argv[3] ?? 4173);

const running = await startStaticServer({ root, port: Number.isFinite(requestedPort) ? requestedPort : 4173 });
console.log(`Serving ${root}`);
console.log(`Open ${running.url}`);
