import test from 'node:test';
import assert from 'node:assert/strict';
import {
    COLOR_B,
    COLOR_G,
    COLOR_R,
    createState,
    describeColor,
    reflect,
    resetState,
    solveLevel,
    snapshotState,
    toggleAt,
    toggleGroup,
    traceLevel,
} from '../cocos-probe/assets/scripts/core/lightCore.ts';
import { PROBE_LEVEL } from '../cocos-probe/assets/scripts/core/probeLevel.ts';

const TARGET = { AB: 1, C: 1, DE: 0, F: 0 };

test('mirror reflection table: "/" and "\\\\" for all four directions', () => {
    // state 0 = "/" : N->E, E->N, S->W, W->S
    assert.deepEqual([0, 1, 2, 3].map((d) => reflect(d, 0)), [1, 0, 3, 2]);
    // state 1 = "\\" : N->W, E->S, S->E, W->N
    assert.deepEqual([0, 1, 2, 3].map((d) => reflect(d, 1)), [3, 2, 1, 0]);
});

test('initial state of the sample level is not solved and has no lamp hits', () => {
    const state = createState(PROBE_LEVEL);
    assert.equal(state.moves, 0);
    assert.equal(state.solved, false);
    assert.deepEqual(state.trace.hits, [0, 0]);
    assert.equal(state.trace.loops, false);
});

test('toggling a mirror toggles every mirror in the same link group', () => {
    const state = createState(PROBE_LEVEL);
    assert.equal(toggleAt(state, 1, 0), 'AB');
    assert.equal(state.groupStates.AB, 1);
    assert.equal(toggleAt(state, 1, 3), 'AB');
    assert.equal(state.groupStates.AB, 0);
    assert.equal(state.moves, 2);
    assert.equal(state.solved, false);
});

test('clicking an empty cell does nothing and costs no move', () => {
    const state = createState(PROBE_LEVEL);
    assert.equal(toggleAt(state, 0, 1), null);
    assert.equal(state.moves, 0);
});

test('the certified target solves the room in exactly four toggles', () => {
    const state = createState(PROBE_LEVEL);
    for (const group of ['AB', 'C', 'DE', 'F']) {
        assert.equal(toggleGroup(state, group), true);
    }
    assert.equal(state.moves, 4);
    assert.equal(state.solved, true);
    assert.deepEqual(state.groupStates, TARGET);
    // receiver 0 is green, receiver 1 is red
    assert.deepEqual(state.trace.hits, [COLOR_G, COLOR_R]);
});

test('solution is order independent: F, DE, C, AB also wins', () => {
    const state = createState(PROBE_LEVEL);
    for (const group of ['F', 'DE', 'C', 'AB']) toggleGroup(state, group);
    assert.equal(state.moves, 4);
    assert.equal(state.solved, true);
    assert.deepEqual(state.trace.hits, [COLOR_G, COLOR_R]);
});

test('exhaustive solver finds one winning configuration out of 16 at distance 4', () => {
    const summary = solveLevel(PROBE_LEVEL);
    assert.equal(summary.totalConfigs, 16);
    assert.equal(summary.unique, true);
    assert.equal(summary.winningConfigs.length, 1);
    assert.equal(summary.shortestDistance, 4);
    assert.deepEqual(summary.winningConfigs[0], TARGET);
});

test('reset returns the room to its initial state', () => {
    const state = createState(PROBE_LEVEL);
    for (const group of ['AB', 'C', 'DE', 'F']) toggleGroup(state, group);
    assert.equal(state.solved, true);
    resetState(state);
    assert.equal(state.moves, 0);
    assert.equal(state.solved, false);
    assert.deepEqual(state.groupStates, { AB: 0, C: 0, DE: 1, F: 1 });
    assert.deepEqual(state.trace.hits, [0, 0]);
});

test('the hard budget blocks the 7th toggle and never lets a lost state win', () => {
    const state = createState(PROBE_LEVEL);
    // Six toggles that return to the initial configuration without solving.
    for (const group of ['AB', 'C', 'AB', 'C', 'DE', 'DE']) {
        assert.equal(toggleGroup(state, group), true);
    }
    assert.equal(state.moves, 6);
    assert.equal(state.solved, false);
    assert.equal(toggleGroup(state, 'F'), false);
    assert.equal(state.moves, 6);
    assert.equal(state.groupStates.F, 1);
});

test('solved state is frozen: further toggles are rejected', () => {
    const state = createState(PROBE_LEVEL);
    for (const group of ['AB', 'C', 'DE', 'F']) toggleGroup(state, group);
    assert.equal(state.solved, true);
    assert.equal(toggleGroup(state, 'AB'), false);
    assert.equal(state.moves, 4);
    assert.deepEqual(state.groupStates, TARGET);
});

test('a beam passes through a receiver and keeps travelling', () => {
    const level = {
        id: 'transparent',
        name: 'transparent',
        width: 4,
        height: 1,
        emitters: [{ x: 0, y: 0, dir: 1, color: COLOR_R }],
        receivers: [
            { x: 1, y: 0, need: COLOR_R },
            { x: 3, y: 0, need: COLOR_R },
        ],
        mirrors: [],
        groups: [],
        walls: [],
        par: 0,
        maxMoves: 0,
        hint: '',
    };
    const trace = traceLevel(level, {});
    assert.deepEqual(trace.hits, [COLOR_R, COLOR_R]);
});

test('a receiver records a wrong colour and is therefore unsatisfied', () => {
    const level = {
        id: 'wrong-colour',
        name: 'wrong-colour',
        width: 3,
        height: 1,
        emitters: [{ x: 0, y: 0, dir: 1, color: COLOR_R }],
        receivers: [{ x: 2, y: 0, need: COLOR_G }],
        mirrors: [],
        groups: [],
        walls: [],
        par: 0,
        maxMoves: 0,
        hint: '',
    };
    const trace = traceLevel(level, {});
    assert.deepEqual(trace.hits, [COLOR_R]);
    const state = createState(level);
    assert.equal(state.solved, false);
});

test('a colour set is accumulated from two independent emitters', () => {
    const level = {
        id: 'accumulate',
        name: 'accumulate',
        width: 3,
        height: 4,
        emitters: [
            { x: 0, y: 1, dir: 1, color: COLOR_R },
            { x: 2, y: 3, dir: 0, color: COLOR_G },
        ],
        receivers: [{ x: 2, y: 1, need: COLOR_R | COLOR_G }],
        mirrors: [],
        groups: [],
        walls: [],
        par: 0,
        maxMoves: 0,
        hint: '',
    };
    const state = createState(level);
    assert.deepEqual(state.trace.hits, [COLOR_R | COLOR_G]);
    assert.equal(state.solved, true);
});

test('a colour set is exact: extra blue light spoils a red+green lamp', () => {
    const level = {
        id: 'exact-set',
        name: 'exact-set',
        width: 3,
        height: 4,
        emitters: [
            { x: 0, y: 1, dir: 1, color: COLOR_R },
            { x: 2, y: 3, dir: 0, color: COLOR_G },
            { x: 2, y: 0, dir: 2, color: COLOR_B },
        ],
        receivers: [{ x: 2, y: 1, need: COLOR_R | COLOR_G }],
        mirrors: [],
        groups: [],
        walls: [],
        par: 0,
        maxMoves: 0,
        hint: '',
    };
    const state = createState(level);
    assert.deepEqual(state.trace.hits, [COLOR_R | COLOR_G | COLOR_B]);
    assert.equal(state.solved, false);
});

test('a wall blocks a beam before the receiver behind it', () => {
    const level = {
        id: 'wall',
        name: 'wall',
        width: 4,
        height: 1,
        emitters: [{ x: 0, y: 0, dir: 1, color: COLOR_R }],
        receivers: [{ x: 3, y: 0, need: COLOR_R }],
        mirrors: [],
        groups: [],
        walls: [{ x: 2, y: 0 }],
        par: 0,
        maxMoves: 0,
        hint: '',
    };
    const state = createState(level);
    assert.deepEqual(state.trace.hits, [0]);
    assert.equal(state.solved, false);
});

test('another emitter is opaque to an incoming beam', () => {
    const level = {
        id: 'emitter-block',
        name: 'emitter-block',
        width: 5,
        height: 1,
        emitters: [
            { x: 0, y: 0, dir: 1, color: COLOR_R },
            { x: 2, y: 0, dir: 0, color: COLOR_G },
        ],
        receivers: [{ x: 4, y: 0, need: COLOR_R }],
        mirrors: [],
        groups: [],
        walls: [],
        par: 0,
        maxMoves: 0,
        hint: '',
    };
    const state = createState(level);
    assert.deepEqual(state.trace.hits, [0]);
    assert.equal(state.solved, false);
});

test('snapshot exposes only serialisable, deterministic state', () => {
    const state = createState(PROBE_LEVEL);
    const snapshot = snapshotState(state);
    assert.equal(snapshot.levelId, 'probe-01');
    assert.equal(snapshot.par, 4);
    assert.equal(snapshot.maxMoves, 6);
    assert.deepEqual(snapshot.hits, [0, 0]);
    assert.equal(JSON.stringify(snapshot).includes('segments'), true);
});

test('colour names cover single colours and mixtures', () => {
    assert.equal(describeColor(COLOR_R), '红光');
    assert.equal(describeColor(COLOR_R | COLOR_B), '红+蓝');
    assert.equal(describeColor(COLOR_R | COLOR_G | COLOR_B), '白光');
});
