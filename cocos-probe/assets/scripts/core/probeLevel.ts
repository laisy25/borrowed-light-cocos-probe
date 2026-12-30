import type { LevelDef } from './lightCore';

/**
 * Bid-stage sample level: two colours, one 5x5 lamp room.
 *
 * Mirrors share a group letter and always toggle together:
 *   AB  (two mirrors on the red route)
 *   C   (single mirror on the red route)
 *   DE  (two mirrors on the green route)
 *   F   (single mirror on the green route)
 *
 * The authored target (AB=1, C=1, DE=0, F=0) is certified by the exhaustive
 * solver in tools/solve-level.mjs. The initial state is the bitwise opposite
 * of that target, so the certified distance is 4 toggles.
 */
export const PROBE_LEVEL: LevelDef = {
    id: 'probe-01',
    name: '灯室 01 · 试光',
    width: 5,
    height: 5,
    emitters: [
        { x: 0, y: 0, dir: 1, color: 1 },
        { x: 0, y: 4, dir: 1, color: 2 },
    ],
    receivers: [
        { x: 4, y: 0, need: 2 },
        { x: 4, y: 4, need: 1 },
    ],
    mirrors: [
        { x: 1, y: 0, group: 'AB' },
        { x: 1, y: 3, group: 'AB' },
        { x: 4, y: 3, group: 'C' },
        { x: 2, y: 4, group: 'DE' },
        { x: 2, y: 1, group: 'DE' },
        { x: 4, y: 1, group: 'F' },
    ],
    groups: [
        { id: 'AB', initial: 0 },
        { id: 'C', initial: 0 },
        { id: 'DE', initial: 1 },
        { id: 'F', initial: 1 },
    ],
    walls: [],
    par: 4,
    maxMoves: 6,
    hint: '先看两条光路各缺哪几面镜子；同字母的镜子总是一起翻转。',
};
