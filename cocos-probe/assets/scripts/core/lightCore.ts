/**
 * Borrowed Light — deterministic optics kernel (bid-stage probe).
 *
 * Pure TypeScript: no Cocos imports, no timers, no randomness, no I/O.
 * The same kernel is used by the Cocos component, Node tests and the
 * exhaustive solver.
 *
 * Coordinates: x grows right, y grows down. Directions: 0=N, 1=E, 2=S, 3=W.
 * Colours are bit masks: R=1, G=2, B=4 (RGB = 7).
 */

export const COLOR_R = 1;
export const COLOR_G = 2;
export const COLOR_B = 4;

export type MirrorState = 0 | 1; // 0 = "/", 1 = "\\"
export type Dir = 0 | 1 | 2 | 3;

export const DX: readonly number[] = [0, 1, 0, -1];
export const DY: readonly number[] = [-1, 0, 1, 0];

export interface EmitterDef {
    x: number;
    y: number;
    dir: Dir;
    color: number;
}

export interface ReceiverDef {
    x: number;
    y: number;
    need: number;
}

export interface MirrorDef {
    x: number;
    y: number;
    group: string;
}

export interface GroupDef {
    id: string;
    initial: MirrorState;
}

export interface WallDef {
    x: number;
    y: number;
}

export interface LevelDef {
    id: string;
    name: string;
    width: number;
    height: number;
    emitters: EmitterDef[];
    receivers: ReceiverDef[];
    mirrors: MirrorDef[];
    groups: GroupDef[];
    walls: WallDef[];
    /** Number of toggles in the certified optimal solution. */
    par: number;
    /** Hard move budget. */
    maxMoves: number;
    hint: string;
}

export interface BeamSegment {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    color: number;
}

export interface TraceResult {
    segments: BeamSegment[];
    hits: number[];
    loops: boolean;
}

export interface LightState {
    level: LevelDef;
    groupStates: Record<string, MirrorState>;
    moves: number;
    solved: boolean;
    trace: TraceResult;
}

export interface SolutionSummary {
    totalConfigs: number;
    winningConfigs: Array<Record<string, MirrorState>>;
    shortestDistance: number;
    unique: boolean;
}

function keyOf(x: number, y: number): string {
    return `${x},${y}`;
}

export function mirrorGroupsAt(level: LevelDef, x: number, y: number): string[] {
    const out: string[] = [];
    for (const mirror of level.mirrors) {
        if (mirror.x === x && mirror.y === y) {
            out.push(mirror.group);
        }
    }
    return out;
}

export function reflect(dir: Dir, state: MirrorState): Dir {
    if (state === 0) {
        // "/" : N->E, E->N, S->W, W->S
        return ([1, 0, 3, 2] as Dir[])[dir];
    }
    // "\\" : N->W, E->S, S->E, W->N
    return ([3, 2, 1, 0] as Dir[])[dir];
}

export function describeColor(mask: number): string {
    if (mask === 0) return '无光';
    if (mask === 7) return '白光';
    if (mask === 1) return '红光';
    if (mask === 2) return '绿光';
    if (mask === 4) return '蓝光';
    const parts: string[] = [];
    if (mask & 1) parts.push('红');
    if (mask & 2) parts.push('绿');
    if (mask & 4) parts.push('蓝');
    return parts.join('+');
}

export function traceLevel(
    level: LevelDef,
    groupStates: Record<string, MirrorState>,
): TraceResult {
    const wallSet = new Set<string>();
    for (const wall of level.walls) {
        wallSet.add(keyOf(wall.x, wall.y));
    }
    const mirrorMap = new Map<string, MirrorState>();
    for (const mirror of level.mirrors) {
        mirrorMap.set(keyOf(mirror.x, mirror.y), groupStates[mirror.group] ?? 0);
    }
    const receiverMap = new Map<string, number>();
    level.receivers.forEach((receiver, index) => {
        receiverMap.set(keyOf(receiver.x, receiver.y), index);
    });
    const emitterSet = new Set<string>();
    for (const emitter of level.emitters) {
        emitterSet.add(keyOf(emitter.x, emitter.y));
    }

    const segments: BeamSegment[] = [];
    const hits = level.receivers.map(() => 0);
    let loops = false;

    for (const emitter of level.emitters) {
        let x = emitter.x;
        let y = emitter.y;
        let dir = emitter.dir;
        const seen = new Set<string>();

        // Bound the walk even if a malformed level produces a cycle that the
        // visited check does not catch (it always does for finite boards, but
        // this is cheap insurance for the UI thread).
        for (let step = 0; step < level.width * level.height * 8 + 8; step += 1) {
            const nx = x + DX[dir];
            const ny = y + DY[dir];
            if (nx < 0 || ny < 0 || nx >= level.width || ny >= level.height) {
                break;
            }
            const cellKey = keyOf(nx, ny);
            const seenKey = `${cellKey},${dir},${emitter.color}`;
            if (seen.has(seenKey)) {
                loops = true;
                break;
            }
            seen.add(seenKey);

            if (wallSet.has(cellKey)) {
                segments.push({ x1: x, y1: y, x2: nx, y2: ny, color: emitter.color });
                break;
            }

            segments.push({ x1: x, y1: y, x2: nx, y2: ny, color: emitter.color });
            x = nx;
            y = ny;

            const receiverIndex = receiverMap.get(cellKey);
            if (receiverIndex !== undefined) {
                hits[receiverIndex] |= emitter.color;
            }
            if (emitterSet.has(cellKey)) {
                break;
            }
            const mirrorState = mirrorMap.get(cellKey);
            if (mirrorState !== undefined) {
                dir = reflect(dir, mirrorState);
            }
            // Empty cells, receivers and (in legacy data) emitters simply
            // advance in the same direction. Receivers are transparent: the
            // beam records the colour and keeps travelling.
        }
    }

    return { segments, hits, loops };
}

export function receiversSatisfied(level: LevelDef, hits: number[]): boolean {
    if (hits.length !== level.receivers.length) return false;
    for (let i = 0; i < level.receivers.length; i += 1) {
        if (hits[i] !== level.receivers[i].need) return false;
    }
    return true;
}

export function createState(level: LevelDef): LightState {
    const groupStates: Record<string, MirrorState> = {};
    for (const group of level.groups) {
        groupStates[group.id] = group.initial;
    }
    const trace = traceLevel(level, groupStates);
    return {
        level,
        groupStates,
        moves: 0,
        solved: receiversSatisfied(level, trace.hits),
        trace,
    };
}

export function resetState(state: LightState): void {
    for (const group of state.level.groups) {
        state.groupStates[group.id] = group.initial;
    }
    state.moves = 0;
    state.trace = traceLevel(state.level, state.groupStates);
    state.solved = receiversSatisfied(state.level, state.trace.hits);
}

export function toggleGroup(state: LightState, groupId: string): boolean {
    if (state.solved) return false;
    if (state.moves >= state.level.maxMoves) return false;
    if (!(groupId in state.groupStates)) return false;
    state.groupStates[groupId] = state.groupStates[groupId] === 0 ? 1 : 0;
    state.moves += 1;
    state.trace = traceLevel(state.level, state.groupStates);
    state.solved = receiversSatisfied(state.level, state.trace.hits);
    return true;
}

export function toggleAt(state: LightState, x: number, y: number): string | null {
    const groups = mirrorGroupsAt(state.level, x, y);
    if (groups.length === 0) return null;
    return toggleGroup(state, groups[0]) ? groups[0] : null;
}

export function snapshotState(state: LightState): Record<string, unknown> {
    return {
        levelId: state.level.id,
        moves: state.moves,
        maxMoves: state.level.maxMoves,
        par: state.level.par,
        solved: state.solved,
        groupStates: { ...state.groupStates },
        hits: [...state.trace.hits],
        loops: state.trace.loops,
        segments: state.trace.segments.length,
    };
}

/**
 * Exhaustive search over all 2^groups configurations. This is the independent
 * certificate used by the level authoring pipeline: it does not trust the
 * solution authored by hand.
 */
export function solveLevel(level: LevelDef): SolutionSummary {
    const groups = level.groups;
    const total = 2 ** groups.length;
    const winningConfigs: Array<Record<string, MirrorState>> = [];
    for (let mask = 0; mask < total; mask += 1) {
        const config: Record<string, MirrorState> = {};
        groups.forEach((group, index) => {
            config[group.id] = ((mask >> index) & 1) as MirrorState;
        });
        const trace = traceLevel(level, config);
        if (receiversSatisfied(level, trace.hits)) {
            winningConfigs.push(config);
        }
    }
    let shortest = Number.POSITIVE_INFINITY;
    for (const config of winningConfigs) {
        let distance = 0;
        for (const group of groups) {
            if (config[group.id] !== group.initial) distance += 1;
        }
        if (distance < shortest) shortest = distance;
    }
    return {
        totalConfigs: total,
        winningConfigs,
        shortestDistance: Number.isFinite(shortest) ? shortest : -1,
        unique: winningConfigs.length === 1,
    };
}
