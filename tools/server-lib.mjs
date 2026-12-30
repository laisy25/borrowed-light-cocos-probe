import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.wasm': 'application/wasm',
    '.bin': 'application/octet-stream',
};

export function startStaticServer({ root, port = 4173, host = '127.0.0.1' }) {
    const rootAbs = resolve(root);
    const server = http.createServer((req, res) => {
        try {
            const url = new URL(req.url ?? '/', `http://${host}`);
            let pathname = decodeURIComponent(url.pathname);
            if (pathname.endsWith('/')) pathname += 'index.html';
            const target = normalize(join(rootAbs, pathname));
            if (target !== rootAbs && !target.startsWith(rootAbs + sep)) {
                res.writeHead(403);
                res.end('Forbidden');
                return;
            }
            if (!existsSync(target) || statSync(target).isDirectory()) {
                res.writeHead(404);
                res.end('Not found');
                return;
            }
            res.writeHead(200, {
                'Content-Type': MIME[extname(target).toLowerCase()] ?? 'application/octet-stream',
                'Cache-Control': 'no-store',
            });
            createReadStream(target).pipe(res);
        } catch (error) {
            res.writeHead(500);
            res.end(String(error));
        }
    });
    return new Promise((resolvePromise, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
            const address = server.address();
            resolvePromise({
                server,
                port: typeof address === 'object' && address ? address.port : port,
                url: `http://${host}:${typeof address === 'object' && address ? address.port : port}/`,
                close: () =>
                    new Promise((done) => {
                        server.close(() => done());
                    }),
            });
        });
    });
}
