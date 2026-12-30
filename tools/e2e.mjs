import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startStaticServer } from './server-lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(here, '..');
const buildRoot = join(projectRoot, 'cocos-probe', 'build', 'web-mobile');
const evidenceDir = join(projectRoot, 'evidence');
mkdirSync(evidenceDir, { recursive: true });

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const checks = [];
function check(name, condition, detail) {
    checks.push({ name, ok: Boolean(condition), detail: detail ?? null });
    if (!condition) throw new Error(`Check failed: ${name} ${detail ? `(${detail})` : ''}`);
}
function sleep(ms) {
    return new Promise((done) => setTimeout(done, ms));
}

const server = await startStaticServer({ root: buildRoot, port: 0 });
let browser;
try {
    browser = await chromium.launch({
        executablePath: CHROME,
        headless: true,
        args: ['--disable-gpu', '--no-sandbox', '--force-device-scale-factor=1'],
    });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();

    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];
    const requestHosts = new Set();
    page.on('console', (message) => {
        if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('requestfailed', (request) => failedRequests.push(`${request.url()} :: ${request.failure()?.errorText}`));
    page.on('request', (request) => {
        try {
            requestHosts.add(new URL(request.url()).host);
        } catch {
            requestHosts.add(request.url());
        }
    });

    await page.goto(server.url, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => Boolean(window.__LIGHT_PROBE__), null, { timeout: 60000 });
    await sleep(600);

    const canvas = page.locator('canvas').first();
    const box = await canvas.boundingBox();
    check('canvas is visible', Boolean(box), JSON.stringify(box));
    check('canvas is 1280x720 at the top-left', Math.abs(box.width - 1280) < 2 && Math.abs(box.height - 720) < 2 && Math.abs(box.x) < 2 && Math.abs(box.y) < 2, JSON.stringify(box));

    const getState = () => page.evaluate(() => window.__LIGHT_PROBE__.getState());
    const cellCenter = (x, y) => page.evaluate(([cx, cy]) => window.__LIGHT_PROBE__.cellCenter(cx, cy), [x, y]);
    async function clickCell(x, y) {
        const center = await cellCenter(x, y);
        const pageX = box.x + ((center.x + 640) / 1280) * box.width;
        const pageY = box.y + ((360 - center.y) / 720) * box.height;
        await page.mouse.click(pageX, pageY);
        await sleep(140);
    }
    async function fresh() {
        await page.locator('canvas').click({ position: { x: 8, y: 8 } });
        await page.keyboard.press('r');
        await sleep(180);
    }

    const initial = await getState();
    check('initial state: 0 moves',
        initial.moves === 0 && initial.solved === false && JSON.stringify(initial.hits) === '[0,0]',
        JSON.stringify(initial));

    await clickCell(1, 0);
    const afterAB = await getState();
    check('real click toggles the AB link group',
        afterAB.moves === 1 && afterAB.groupStates.AB === 1 && afterAB.groupStates.C === 0,
        JSON.stringify(afterAB));

    await clickCell(1, 3);
    const afterABSecondFace = await getState();
    check('clicking the second AB mirror toggles the same group',
        afterABSecondFace.moves === 2 && afterABSecondFace.groupStates.AB === 0,
        JSON.stringify(afterABSecondFace));

    await fresh();
    const afterReset = await getState();
    check('keyboard R resets the room',
        afterReset.moves === 0 && afterReset.solved === false &&
            JSON.stringify(afterReset.groupStates) === JSON.stringify({ AB: 0, C: 0, DE: 1, F: 1 }),
        JSON.stringify(afterReset));

    await clickCell(0, 1);
    const afterEmptyClick = await getState();
    check('an empty cell click is ignored',
        afterEmptyClick.moves === 0 && afterEmptyClick.solved === false,
        JSON.stringify(afterEmptyClick));

    for (const [x, y] of [[1, 0], [4, 3], [2, 4], [4, 1]]) {
        await clickCell(x, y);
    }
    const solved = await getState();
    check('four real mouse clicks solve the room',
        solved.moves === 4 && solved.solved === true &&
            JSON.stringify(solved.hits) === '[2,1]' &&
            JSON.stringify(solved.groupStates) === JSON.stringify({ AB: 1, C: 1, DE: 0, F: 0 }),
        JSON.stringify(solved));
    await page.screenshot({ path: join(evidenceDir, 'probe-solved.png') });

    await clickCell(1, 0);
    const afterSolvedClick = await getState();
    check('solved state is frozen against further clicks',
        afterSolvedClick.moves === 4 && afterSolvedClick.solved === true,
        JSON.stringify(afterSolvedClick));

    await fresh();
    for (const [x, y] of [[1, 0], [4, 3], [1, 0], [4, 3], [2, 4], [2, 4]]) {
        await clickCell(x, y);
    }
    const atBudget = await getState();
    check('six wasted toggles fill the budget without winning',
        atBudget.moves === 6 && atBudget.solved === false,
        JSON.stringify(atBudget));
    await clickCell(4, 1);
    const afterBudgetClick = await getState();
    check('the seventh toggle is rejected', afterBudgetClick.moves === 6, JSON.stringify(afterBudgetClick));
    await fresh();
    await page.screenshot({ path: join(evidenceDir, 'probe-initial.png') });

    const otherHosts = [...requestHosts].filter((host) => !host.startsWith('127.0.0.1') && host !== 'localhost');
    check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));
    check('no page errors', pageErrors.length === 0, pageErrors.join(' | '));
    check('no failed requests', failedRequests.length === 0, failedRequests.join(' | '));
    check('no requests leave the local server', otherHosts.length === 0, otherHosts.join(' | '));

    const result = {
        environment: {
            node: process.version,
            chrome: await browser.version(),
            viewport: '1280x720',
            headless: true,
            date: new Date().toISOString(),
        },
        checks,
        passed: checks.filter((item) => item.ok).length,
        total: checks.length,
        consoleErrors,
        pageErrors,
        failedRequests,
        requestHosts: [...requestHosts],
    };
    writeFileSync(join(evidenceDir, 'e2e-result.json'), JSON.stringify(result, null, 2) + '\n', 'utf8');
    console.log(JSON.stringify({ passed: result.passed, total: result.total, chrome: result.environment.chrome, requestHosts: result.requestHosts }));
    for (const item of checks) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.name}`);
} finally {
    if (browser) await browser.close();
    await server.close();
}
