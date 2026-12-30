import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { solveLevel, traceLevel } from '../cocos-probe/assets/scripts/core/lightCore.ts';
import { PROBE_LEVEL } from '../cocos-probe/assets/scripts/core/probeLevel.ts';

const here = dirname(fileURLToPath(import.meta.url));
const evidenceDir = resolve(here, '..', 'evidence');
mkdirSync(evidenceDir, { recursive: true });

const summary = solveLevel(PROBE_LEVEL);
const target = summary.winningConfigs[0] ?? null;
const targetTrace = target ? traceLevel(PROBE_LEVEL, target) : null;

const report = {
    levelId: PROBE_LEVEL.id,
    levelName: PROBE_LEVEL.name,
    board: `${PROBE_LEVEL.width}x${PROBE_LEVEL.height}`,
    groups: PROBE_LEVEL.groups,
    mirrors: PROBE_LEVEL.mirrors.length,
    emitters: PROBE_LEVEL.emitters.length,
    receivers: PROBE_LEVEL.receivers.length,
    totalConfigs: summary.totalConfigs,
    winningConfigs: summary.winningConfigs,
    unique: summary.unique,
    shortestDistance: summary.shortestDistance,
    par: PROBE_LEVEL.par,
    maxMoves: PROBE_LEVEL.maxMoves,
    targetTrace: targetTrace
        ? {
              hits: targetTrace.hits,
              segments: targetTrace.segments.length,
              loops: targetTrace.loops,
          }
        : null,
};

const json = JSON.stringify(report, null, 2) + '\n';
writeFileSync(join(evidenceDir, 'solver-report.json'), json, 'utf8');
console.log(json);
if (!summary.unique || summary.shortestDistance !== PROBE_LEVEL.par) {
    console.error('Probe level is not certified as a unique 4-toggle solution.');
    process.exit(1);
}
