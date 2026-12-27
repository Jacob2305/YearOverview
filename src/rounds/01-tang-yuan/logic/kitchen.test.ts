import { describe, expect, it } from 'vitest';
import { content } from '../content';
import { makeRng } from '../../../ui/rng';
import {
  allItems, applyAction, createKitchen, normalize, planGrab, potStage, settle, totalPlates, workProgress,
} from './kitchen';
import { difficulty, makePlan, orderGap, orderLife } from './orders';
import { roundScore, starsFor, targetsFor } from './scoring';
import { nextStep } from './guide';
import { openAt, OPEN_KEY, proposeOpen, readyCount, readyKey } from './opening';
import { practiceContent } from './practice';
import { splitTime } from '../play/timing';
import { watchOpening } from '../play/opening';
import type { RoundNet } from '../../types';
import type { Action, HintCode, Item, Kitchen, RecipeId } from './types';

// Tiles of the default map (column_row).
const D = '1_0', B = '2_0', S = '3_0', M1 = '4_0', M2 = '0_3';
const K1 = '0_1', K2 = '0_2';
const C1 = '3_2', C2 = '4_2';
const P1 = '7_1', P2 = '7_2';
const L = '7_4', O = '7_5', X = '1_6';
const W = '5_6', R = '6_6'; // sink, dirty-plate spot
const FLOOR = '2_2';

const c = content;
const mk = (seed = 'test', players = 2) => createKitchen({ content: c, seed, players, kitchenMs: c.kitchenMs });

/** Apply and expect it to work. */
function ok(s: Kitchen, a: Action, now: number): Kitchen {
  const r = applyAction(s, a, now);
  expect(r.ok, `${a.type} ${'tile' in a ? a.tile : ''} at ${now}: ${r.hint}`).toBe(true);
  return r.state;
}
/** Apply and expect it to be refused with this hint, changing nothing. */
function refused(s: Kitchen, a: Action, now: number, hint: HintCode) {
  const before = JSON.stringify(s);
  const r = applyAction(s, a, now);
  expect(r.ok).toBe(false);
  expect(r.hint).toBe(hint);
  expect(r.state).toBe(s);
  expect(JSON.stringify(s)).toBe(before);
}
const grab = (by: string, tile: string): Action => ({ type: 'grab', by, tile });
const work = (by: string, tile: string): Action => ({ type: 'work', by, tile });

function uniqueIds(s: Kitchen) {
  const ids = allItems(s).map((i) => i.id);
  expect(new Set(ids).size).toBe(ids.length);
}

/** Kneaded dough left on kneading board K1 (A's hands are empty). Returns [state, time]. */
function kneadedDough(s: Kitchen, now: number, by = 'A'): [Kitchen, number] {
  s = ok(s, grab(by, D), now);
  s = ok(s, grab(by, K1), now + 100);
  s = ok(s, work(by, K1), now + 200);
  const t = now + 200 + c.kneadMs;
  s = settle(s, t);
  expect(s.tiles[K1]).toMatchObject({ k: 'dough', done: true });
  expect(s.held[by]).toBeUndefined();
  return [s, t + 100];
}
/** Raw red beans → cutting board M1 → mash → mashed bean in A's hands. */
function mashedBean(s: Kitchen, now: number, by = 'A'): [Kitchen, number] {
  s = ok(s, grab(by, B), now);
  expect(s.held[by]).toMatchObject({ k: 'beans' });
  expect(s.held[by].done).toBeFalsy();
  s = ok(s, grab(by, M1), now + 100);
  s = ok(s, work(by, M1), now + 200);
  const t = now + 200 + c.mashMs;
  s = ok(s, grab(by, M1), t);
  expect(s.held[by]).toMatchObject({ k: 'beans', done: true });
  return [s, t + 100];
}

describe('recipes from crate to served (knead → mash → filling → cooker → plate → serve)', () => {
  const cases: { recipe: RecipeId; make: (s: Kitchen, t: number) => [Kitchen, number] }[] = [
    {
      recipe: 'bean',
      make(s, t) {
        [s, t] = kneadedDough(s, t);
        [s, t] = mashedBean(s, t);
        s = ok(s, grab('A', K1), t); // mashed bean onto the dough on the board
        expect(s.tiles[K1]).toMatchObject({ bean: true });
        s = ok(s, grab('A', K1), t + 100); // take the filled dough
        return [s, t + 200];
      },
    },
    {
      recipe: 'sesame',
      make(s, t) {
        [s, t] = kneadedDough(s, t);
        s = ok(s, grab('A', S), t); // take sesame (hands empty)
        s = ok(s, grab('A', K1), t + 100); // sesame onto the dough
        expect(s.tiles[K1]).toMatchObject({ k: 'dough', sesame: true });
        s = ok(s, grab('A', K1), t + 200);
        return [s, t + 300];
      },
    },
    {
      recipe: 'double',
      make(s, t) {
        [s, t] = kneadedDough(s, t);
        s = ok(s, grab('A', K1), t); // take the kneaded dough...
        s = ok(s, grab('A', C1), t + 100); // ...and put it on a counter
        [s, t] = mashedBean(s, t + 200);
        s = ok(s, grab('A', C2), t); // mashed bean on another counter
        s = ok(s, grab('A', C1), t + 100); // pick up the dough
        s = ok(s, grab('A', C2), t + 200); // holding dough, tap the bean: it goes on
        s = ok(s, grab('A', C1), t + 300); // dough back down
        s = ok(s, grab('A', S), t + 400);
        s = ok(s, grab('A', C1), t + 500);
        s = ok(s, grab('A', C1), t + 600);
        expect(s.held.A).toMatchObject({ bean: true, sesame: true, done: true });
        return [s, t + 700];
      },
    },
  ];

  it.each(cases)('$recipe', ({ recipe, make }) => {
    let s = mk();
    s = ok(s, { type: 'devOrder', recipe }, 0);
    let t: number;
    [s, t] = make(s, 1000);
    s = ok(s, grab('A', P1), t);
    expect(s.held.A).toBeUndefined();
    s = ok(s, grab('B', L), t + 100); // B takes a plate
    expect(s.held.B).toMatchObject({ k: 'plate' });
    refused(s, grab('B', P1), t + c.cookMs - 1, 'notReady');
    refused(s, grab('A', P1), t + c.cookMs, 'needPlate'); // empty hands can't take it out
    s = ok(s, grab('B', P1), t + c.cookMs); // plate in hand: take it out
    expect(s.held.B).toMatchObject({ k: 'dish' });
    expect(s.held.B.spoiled).toBeFalsy();
    expect(s.pots[P1]).toBeUndefined();
    const before = s.points;
    s = ok(s, grab('B', O), t + c.cookMs + 100);
    expect(s.points - before).toBeGreaterThanOrEqual(c.points[recipe]);
    expect(s.points - before).toBeLessThanOrEqual(c.points[recipe] + c.tipMax);
    expect(s.served).toBe(1);
    expect(s.held.B).toBeUndefined(); // the plate went out with the food
    expect(s.log[s.log.length - 1]).toMatchObject({ kind: 'served', recipe });
    uniqueIds(s);
    // ...and comes back dirty a little later.
    expect(s.returns).toEqual([t + c.cookMs + 100 + c.dirtyReturnMs]);
    s = settle(s, t + c.cookMs + 100 + c.dirtyReturnMs);
    expect(s.dirty).toBe(1);
    expect(s.plates).toBe(c.plates - 1);
    expect(totalPlates(s)).toBe(c.plates);
  });

  it('plain dough can be cooked, but nobody wants it: trash it, keep the plate', () => {
    let s = mk();
    s.orders = [{ id: 0, recipe: 'sesame', at: 0, until: 999_999 }];
    let t: number;
    [s, t] = kneadedDough(s, 1000);
    s = ok(s, grab('A', K1), t);
    s = ok(s, grab('A', P1), t + 100); // plain dough goes in
    expect(s.pots[P1]).toMatchObject({ bean: false, sesame: false });
    s = ok(s, grab('A', L), t + 200);
    s = ok(s, grab('A', P1), t + 100 + c.cookMs);
    expect(s.held.A).toMatchObject({ k: 'dish' });
    refused(s, grab('A', O), t + 200 + c.cookMs, 'plainServe');
    s = ok(s, grab('A', X), t + 300 + c.cookMs);
    expect(s.held.A).toMatchObject({ k: 'plate' }); // food gone, plate kept
    s = ok(s, grab('A', L), t + 400 + c.cookMs); // plate back on the stack
    expect(s.held.A).toBeUndefined();
  });
});

describe('invalid actions do nothing', () => {
  /** A kitchen where A holds `held` and `tile` contains `onTile`. */
  function setup(held?: Item, tile?: string, onTile?: Item, extra?: (s: Kitchen) => void): Kitchen {
    const s = mk();
    if (held) s.held.A = held;
    if (tile && onTile) s.tiles[tile] = onTile;
    extra?.(s);
    return s;
  }
  const raw: Item = { id: 'x1', k: 'dough' };
  const kneaded: Item = { id: 'x2', k: 'dough', done: true };
  const rawBeans: Item = { id: 'x3', k: 'beans' };
  const beans: Item = { id: 'x4', k: 'beans', done: true };
  const ses: Item = { id: 'x5', k: 'sesame' };
  const sesFood: Item = { id: 'x6', k: 'dough', done: true, sesame: true };
  const beanFood: Item = { id: 'x7', k: 'dough', done: true, bean: true };
  const dish: Item = { id: 'x8', k: 'dish', sesame: true };
  const burnt: Item = { id: 'x9', k: 'dish', bean: true, spoiled: true };
  const plain: Item = { id: 'x10', k: 'dish' };
  const plate: Item = { id: 'x11', k: 'plate' };
  const dirty: Item = { id: 'x12', k: 'dirty' };
  const readyPot = (s: Kitchen) => { s.pots[P1] = { bean: true, sesame: false, at: 0 }; };
  const t = c.cookMs + 500; // a pot that went in at 0 is ready now

  const table: [string, Kitchen, Action, HintCode][] = [
    // Storage needs empty hands (no more "tap the crate to add it").
    ['kneaded dough at the sesame crate', setup(kneaded), grab('A', S), 'handsFull'],
    ['kneaded dough at the bean crate', setup(kneaded), grab('A', B), 'handsFull'],
    ['plate at the sesame crate', setup(plate), grab('A', S), 'handsFull'],
    ['plate at the dough crate', setup(plate), grab('A', D), 'handsFull'],
    ['beans at the sesame crate', setup(beans), grab('A', S), 'handsFull'],
    ['hands full at the dough crate', setup(beans), grab('A', D), 'handsFull'],
    ['dough at the plate stack', setup(kneaded), grab('A', L), 'handsFull'],
    ['dish at the plate stack', setup(dish), grab('A', L), 'handsFull'],
    // Plates and washing.
    ['no clean plates left', setup(undefined, undefined, undefined, (s) => { s.plates = 0; }), grab('A', L), 'noPlates'],
    ['dirty plate onto the plate stack', setup(dirty), grab('A', L), 'washFirst'],
    ['dirty plate into a cooker', setup(dirty), grab('A', P1), 'washFirst'],
    ['take out with a dirty plate', setup(dirty, undefined, undefined, readyPot), grab('A', P1), 'washFirst'],
    ['dirty plate to the window', setup(dirty), grab('A', O), 'serveHere'],
    ['dirty plate onto food', setup(dirty, C1, sesFood), grab('A', C1), 'tileFull'],
    ['filling onto a dirty plate', setup(ses, C1, dirty), grab('A', C1), 'tileFull'],
    ['clean plate in the trash', setup(plate), grab('A', X), 'keepPlate'],
    ['dirty plate in the trash', setup(dirty), grab('A', X), 'keepPlate'],
    ['sesame in the sink', setup(ses), grab('A', W), 'sinkOnly'],
    ['clean plate in the sink', setup(plate), grab('A', W), 'sinkOnly'],
    ['second dirty plate in a full sink', setup(dirty, W, { ...dirty, id: 'y' }), grab('A', W), 'tileFull'],
    ['empty sink, empty hands', setup(), grab('A', W), 'nothingHere'],
    ['no dirty plates back yet', setup(), grab('A', R), 'noDirty'],
    ['hands full at the dirty plates', setup(ses, undefined, undefined, (s) => { s.dirty = 2; }), grab('A', R), 'handsFull'],
    ['wash an empty sink', setup(), work('A', W), 'nothingToWork'],
    // Raw beans go onto nothing.
    ['raw beans onto kneaded dough', setup(rawBeans, C1, kneaded), grab('A', C1), 'mashFirst'],
    ['kneaded dough onto raw beans', setup(kneaded, C1, rawBeans), grab('A', C1), 'mashFirst'],
    ['raw beans onto dough on the board', setup(rawBeans, K1, kneaded), grab('A', K1), 'mashFirst'],
    ['raw beans in the cooker', setup(rawBeans), grab('A', P1), 'mashFirst'],
    ['raw beans onto a plate', setup(rawBeans, C1, plate), grab('A', C1), 'tileFull'],
    // Fillings.
    ['sesame on raw dough (counter)', setup(ses, C1, raw), grab('A', C1), 'kneadFirst'],
    ['raw dough onto sesame', setup(raw, C1, ses), grab('A', C1), 'kneadFirst'],
    ['mashed beans on raw dough', setup(beans, C1, raw), grab('A', C1), 'kneadFirst'],
    ['second sesame (counter)', setup(ses, C1, sesFood), grab('A', C1), 'duplicate'],
    ['second beans', setup(beans, C1, beanFood), grab('A', C1), 'duplicate'],
    ['beans + sesame', setup(beans, C1, ses), grab('A', C1), 'cantCombine'],
    ['sesame + sesame', setup(ses, C1, { ...ses, id: 'y' }), grab('A', C1), 'cantCombine'],
    ['dough + dough', setup(kneaded, C1, raw), grab('A', C1), 'cantCombine'],
    ['dish onto food', setup(dish, C1, sesFood), grab('A', C1), 'tileFull'],
    ['filling onto a dish', setup(ses, C1, dish), grab('A', C1), 'tileFull'],
    ['plate onto food', setup(plate, C1, sesFood), grab('A', C1), 'tileFull'],
    // Cooker.
    ['raw dough in cooker', setup(raw), grab('A', P1), 'kneadFirst'],
    ['mashed beans in cooker', setup(beans), grab('A', P1), 'notFood'],
    ['sesame in cooker', setup(ses), grab('A', P1), 'notFood'],
    ['busy cooker', setup(sesFood, undefined, undefined, readyPot), grab('A', P1), 'potBusy'],
    ['dish back into a cooker', setup(dish), grab('A', P1), 'handsFull'],
    ['empty cooker, empty hands', setup(), grab('A', P1), 'potEmpty'],
    ['empty cooker, plate', setup(plate), grab('A', P1), 'potEmpty'],
    ['take out with empty hands', setup(undefined, undefined, undefined, readyPot), grab('A', P1), 'needPlate'],
    ['take out holding sesame', setup(ses, undefined, undefined, readyPot), grab('A', P1), 'needPlate'],
    ['take out holding a dish', setup(dish, undefined, undefined, readyPot), grab('A', P1), 'needPlate'],
    ['take out burnt with empty hands', setup(undefined, undefined, undefined, (s) => { s.pots[P1] = { bean: true, sesame: false, at: -c.cookMs - c.readyMs }; }), grab('A', P1), 'needPlate'],
    // Window.
    ['uncooked food to the window', setup(sesFood), grab('A', O), 'cookFirst'],
    ['nothing to serve', setup(), grab('A', O), 'serveHere'],
    ['dough to the window', setup(raw), grab('A', O), 'serveHere'],
    ['empty plate to the window', setup(plate), grab('A', O), 'serveHere'],
    ['burnt dish to the window', setup(burnt), grab('A', O), 'spoiledServe'],
    ['plain dish to the window', setup(plain), grab('A', O), 'plainServe'],
    // Elsewhere.
    ['put on the floor', setup(sesFood), grab('A', FLOOR), 'cantPutHere'],
    ['empty counter', setup(), grab('A', C1), 'nothingHere'],
    ['empty trash', setup(), grab('A', X), 'nothingHere'],
    ['knead at a counter', setup(undefined, C1, raw), work('A', C1), 'nothingToWork'],
    ['knead kneaded dough', setup(undefined, K1, kneaded), work('A', K1), 'nothingToWork'],
    ['knead beans', setup(undefined, K1, rawBeans), work('A', K1), 'nothingToWork'],
    ['mash on a counter', setup(undefined, C1, rawBeans), work('A', C1), 'nothingToWork'],
    ['mash dough on the cutting board', setup(undefined, M1, raw), work('A', M1), 'nothingToWork'],
    ['mash mashed beans', setup(undefined, M1, beans), work('A', M1), 'nothingToWork'],
  ];
  it.each(table)('%s', (_name, s, a, hint) => refused(s, a, t, hint));

  it('serving something nobody ordered is refused and you keep it', () => {
    const s = mk();
    s.orders = [{ id: 0, recipe: 'sesame', at: 0, until: 60_000 }];
    s.held.A = { id: 'x1', k: 'dish', bean: true };
    refused(s, grab('A', O), 100, 'notOrdered');
  });

  it('nothing happens before the kitchen opens or after time is up', () => {
    const s = mk();
    refused(s, grab('A', D), -1, 'notYet');
    refused(s, grab('A', D), c.kitchenMs, 'timeUp');
  });

  it('a fresh thing can go back in its storage; anything can go in the trash', () => {
    let s = mk();
    s = ok(s, grab('A', S), 100);
    s = ok(s, grab('A', S), 200); // put back
    expect(s.held.A).toBeUndefined();
    s = ok(s, grab('A', B), 250);
    s = ok(s, grab('A', B), 260); // raw beans back
    s = ok(s, grab('A', L), 270);
    s = ok(s, grab('A', L), 280); // plate back
    expect(s.held.A).toBeUndefined();
    s.held.A = { id: 'x1', k: 'sesame' };
    s = ok(s, grab('A', X), 300);
    expect(s.held.A).toBeUndefined();
    s.held.A = { id: 'x2', k: 'beans' }; // raw beans can be trashed
    s = ok(s, grab('A', X), 310);
    expect(s.held.A).toBeUndefined();
  });

  it('raw beans may sit on a counter or a cutting board', () => {
    let s = mk();
    s = ok(s, grab('A', B), 100);
    s = ok(s, grab('A', C1), 200);
    s = ok(s, grab('A', C1), 300);
    s = ok(s, grab('A', M2), 400);
    expect(s.tiles[M2]).toMatchObject({ k: 'beans' });
  });
});

describe('two players at once (each action is one transaction)', () => {
  it('two grabs of the same item: exactly one gets it', () => {
    let s = mk();
    s.tiles[C1] = { id: 'x1', k: 'sesame' };
    s = ok(s, grab('A', C1), 100);
    refused(s, grab('B', C1), 100, 'nothingHere');
    expect(s.held.A?.id).toBe('x1');
    expect(s.held.B).toBeUndefined();
    uniqueIds(s);
  });

  it('two players taking the same tang yuan out: exactly one gets it', () => {
    let s = mk();
    s.pots[P1] = { bean: true, sesame: false, at: 0 };
    s.held.A = { id: 'p1', k: 'plate' };
    s.held.B = { id: 'p2', k: 'plate' };
    s = ok(s, grab('A', P1), c.cookMs);
    refused(s, grab('B', P1), c.cookMs, 'potEmpty');
    expect(s.held.A.k).toBe('dish');
    expect(s.held.B.k).toBe('plate'); // B keeps the empty plate
  });

  it('two players loading the same cooker: the second keeps their food', () => {
    let s = mk();
    s.held.A = { id: 'x1', k: 'dough', done: true, sesame: true };
    s.held.B = { id: 'x2', k: 'dough', done: true, bean: true };
    s = ok(s, grab('A', P1), 100);
    refused(s, grab('B', P1), 100, 'potBusy');
    expect(s.held.B.id).toBe('x2');
    s = ok(s, grab('B', P2), 110);
    expect(Object.keys(s.pots).sort()).toEqual([P1, P2]);
  });
});

describe('kneading pauses and resumes (progress is saved)', () => {
  it('walk away, someone else finishes', () => {
    const need = c.kneadMs;
    let s = mk();
    s.tiles[K1] = { id: 'x1', k: 'dough' };
    s = ok(s, work('A', K1), 1000);
    expect(workProgress(s.cfg, 'K', s.tiles[K1], 1000 + need / 2)).toBeCloseTo(0.5);
    s = ok(s, { type: 'stopWork', by: 'A' }, 1000 + need / 2);
    // A long break: nothing moves on.
    s = settle(s, 60_000);
    expect(s.tiles[K1].work).toBe(need / 2);
    expect(s.tiles[K1].done).toBeFalsy();
    // B picks it up again and only needs the other half.
    s = ok(s, work('B', K1), 60_000);
    expect(settle(s, 60_000 + need / 2 - 1).tiles[K1].done).toBeFalsy();
    s = settle(s, 60_000 + need / 2);
    expect(s.tiles[K1]).toMatchObject({ done: true });
    expect(s.tiles[K1].by).toBeUndefined();
  });

  it('taking the dough off keeps its progress for the other board', () => {
    let s = mk();
    s.tiles[K1] = { id: 'x1', k: 'dough' };
    s = ok(s, work('A', K1), 0);
    s = ok(s, grab('A', K1), 1000); // take it away mid-knead
    expect(s.held.A.work).toBe(1000);
    expect(s.held.A.by).toBeUndefined();
    s = ok(s, grab('A', K2), 1100);
    s = ok(s, work('B', K2), 2000);
    s = settle(s, 2000 + c.kneadMs - 1000);
    expect(s.tiles[K2].done).toBe(true);
  });

  it('starting work elsewhere stops the first job', () => {
    let s = mk();
    s.tiles[K1] = { id: 'x1', k: 'dough' };
    s.tiles[K2] = { id: 'x2', k: 'dough' };
    s = ok(s, work('A', K1), 0);
    s = ok(s, work('A', K2), 500);
    expect(s.tiles[K1].work).toBe(500);
    expect(s.tiles[K1].by).toBeUndefined();
    expect(s.tiles[K2].by).toBe('A');
  });
});

describe('cooking timing', () => {
  const withPot = () => {
    let s = mk();
    s.held.A = { id: 'x1', k: 'dough', done: true, bean: true };
    s = ok(s, grab('A', P1), 1000);
    return s;
  };
  it('cooking, ready, spoiled', () => {
    const s = withPot();
    const pot = s.pots[P1];
    expect(potStage(s.cfg, pot, 1000 + c.cookMs - 1).stage).toBe('cooking');
    expect(potStage(s.cfg, pot, 1000 + c.cookMs).stage).toBe('ready');
    expect(potStage(s.cfg, pot, 1000 + c.cookMs + c.readyMs - 1).stage).toBe('ready');
    expect(potStage(s.cfg, pot, 1000 + c.cookMs + c.readyMs).stage).toBe('spoiled');
  });
  it('a long gap with no actions: settle at once = settle in small steps', () => {
    const s = withPot();
    const end = c.kitchenMs - 1000;
    const once = settle(s, end);
    let steps = s;
    for (let t = 1000; t <= end; t += 777) steps = settle(steps, t);
    steps = settle(steps, end);
    expect(steps).toEqual(once);
    expect(settle(once, end)).toBe(once); // settling again changes nothing
    expect(potStage(once.cfg, once.pots[P1], once.t).stage).toBe('spoiled');
    // Orders kept coming and running out while nobody touched anything.
    expect(once.missed).toBeGreaterThan(0);
    expect(once.orders.length).toBeGreaterThan(0);
    expect(once.orders.length).toBeLessThanOrEqual(c.orders.maxOpen);
  });
  it('burnt food: take it out with a plate, it cannot be served, trash it (keep the plate), the cooker is free', () => {
    let s = mk();
    s.orders = [{ id: 0, recipe: 'bean', at: 0, until: 999_999 }];
    s.pots[P1] = { bean: true, sesame: false, at: 0 };
    const t = c.cookMs + c.readyMs + 10;
    refused(s, grab('A', P1), t, 'needPlate');
    s = ok(s, grab('A', L), t);
    s = ok(s, grab('A', P1), t + 10);
    expect(s.held.A).toMatchObject({ k: 'dish', spoiled: true });
    expect(s.pots[P1]).toBeUndefined();
    refused(s, grab('A', O), t + 20, 'spoiledServe');
    s = ok(s, grab('A', X), t + 30);
    expect(s.held.A).toMatchObject({ k: 'plate' });
  });
  it('mashing pauses and resumes like kneading', () => {
    let s = mk();
    s.tiles[M1] = { id: 'x1', k: 'beans' };
    s = ok(s, work('A', M1), 0);
    s = ok(s, { type: 'stopWork', by: 'A' }, c.mashMs / 2);
    s = settle(s, 30_000);
    expect(s.tiles[M1].done).toBeFalsy();
    s = ok(s, work('B', M1), 30_000);
    s = settle(s, 30_000 + c.mashMs / 2);
    expect(s.tiles[M1]).toMatchObject({ k: 'beans', done: true });
  });
  it('dev: spoil all cookers', () => {
    let s = mk();
    s.pots[P1] = { bean: true, sesame: false, at: 1000 };
    s = ok(s, { type: 'devSpoil' }, 2000);
    expect(potStage(s.cfg, s.pots[P1], 2000).stage).toBe('spoiled');
  });
});

describe('orders: timing by difficulty, and score', () => {
  it('each order lasts as long as its recipe allows: both fillings get more time', () => {
    const s = mk();
    for (const r of ['bean', 'sesame', 'double'] as RecipeId[]) expect(orderLife(s.cfg, r)).toBe(c.orders.lifeMs[r]);
    expect(difficulty('bean')).toBe(1);
    expect(difficulty('sesame')).toBe(1);
    expect(difficulty('double')).toBe(2);
    expect(c.orders.lifeMs.double).toBeGreaterThan(c.orders.lifeMs.bean);
    expect(c.orders.lifeMs.double).toBeGreaterThan(c.orders.lifeMs.sesame);
    // Real orders follow it.
    const late = settle(s, 200_000);
    for (const o of late.orders) expect(o.until - o.at).toBe(c.orders.lifeMs[o.recipe]);
    // A dev order of each kind too.
    let t = mk();
    t = ok(t, { type: 'devOrder', recipe: 'double' }, 100);
    t = ok(t, { type: 'devOrder', recipe: 'sesame' }, 100);
    const [d, se] = t.orders.slice(-2);
    expect(d.until - d.at).toBe(c.orders.lifeMs.double);
    expect(se.until - se.at).toBe(c.orders.lifeMs.sesame);
  });
  it('orders come often (gap shrinks over the round) and up to maxOpen at once', () => {
    const s = mk();
    expect(orderGap(s.cfg, 0)).toBe(c.orders.gapStartMs);
    expect(orderGap(s.cfg, c.kitchenMs)).toBe(c.orders.gapEndMs);
    // Nobody cooks for a minute: the ticket rail fills up.
    expect(settle(s, 40_000).orders.length).toBe(c.orders.maxOpen);
  });
  it('a shorter (dev) round scales the time limits and gaps', () => {
    const s = createKitchen({ content: c, seed: 'x', players: 2, kitchenMs: c.kitchenMs / 2 });
    expect(s.cfg.lifeMs.double).toBe(c.orders.lifeMs.double / 2);
    expect(s.cfg.gapStartMs).toBe(c.orders.gapStartMs / 2);
  });
  it('an expired order is charged only once', () => {
    let s = mk();
    s.points = 100;
    const first = s.orders[0];
    s = settle(s, first.until - 1);
    expect(s.missed).toBe(0);
    s = settle(s, first.until);
    expect(s.missed).toBe(1);
    expect(s.points).toBe(100 - c.expiryPenalty);
    s = settle(s, first.until);
    s = settle(s, first.until + 1);
    expect(s.missed).toBe(1);
    expect(s.points).toBe(100 - c.expiryPenalty);
    expect(s.log.filter((l) => l.kind === 'expired').length).toBe(1);
  });
  it('score never goes below 0', () => {
    const s = settle(mk(), c.kitchenMs);
    expect(s.missed).toBeGreaterThan(3);
    expect(s.points).toBe(0);
  });
  it('first order at once; serving the only order brings a new one at once', () => {
    let t = mk();
    expect(t.orders.length).toBe(1);
    t.held.A = { id: 'x1', k: 'dish', ...fill(t.orders[0].recipe) };
    t = ok(t, grab('A', O), 1000);
    expect(t.orders.length).toBe(1);
    expect(t.orders[0].id).toBe(1);
  });
  it('serving fills the matching order that runs out soonest, with a tip', () => {
    let s = mk();
    s.orders = [
      { id: 5, recipe: 'bean', at: 0, until: 80_000 },
      { id: 6, recipe: 'sesame', at: 0, until: 30_000 },
      { id: 7, recipe: 'bean', at: 0, until: 40_000 },
    ];
    s.held.A = { id: 'x1', k: 'dish', bean: true };
    s = ok(s, grab('A', O), 0);
    expect(s.orders.map((o) => o.id)).toEqual([5, 6]);
    expect(s.points).toBe(c.points.bean + c.tipMax);
  });
  it('same seed gives the same recipe sequence; first two are single', () => {
    const a = makePlan('room1:tang-yuan:0', 80, 2, 0.35);
    expect(makePlan('room1:tang-yuan:0', 80, 2, 0.35)).toBe(a);
    expect(makePlan('room2:tang-yuan:0', 80, 2, 0.35)).not.toBe(a);
    expect(a.slice(0, 2)).not.toContain('d');
    expect(a).toContain('d');
    // Two teams, same seed: identical orders over the whole round.
    const t1 = settle(mk('same'), 250_000);
    const t2 = settle(mk('same', 5), 250_000);
    expect(t1.orders).toEqual(t2.orders);
    expect(t1.plan).toBe(t2.plan);
  });
  it('stars and round score', () => {
    const t = targetsFor(4, c.starTargets);
    expect(t).toEqual(c.starTargets[4]);
    expect(targetsFor(9, c.starTargets)).toEqual(c.starTargets[6]);
    expect(targetsFor(0, c.starTargets)).toEqual(c.starTargets[1]);
    expect(starsFor(t[0] - 1, t)).toBe(0);
    expect(starsFor(t[0], t)).toBe(1);
    expect(starsFor(t[2], t)).toBe(3);
    expect(roundScore(t[2] / 2, t)).toBe(50);
    expect(roundScore(t[2] * 3, t)).toBe(100);
  });
  it('star targets grow with team size and stay below what a perfect kitchen could earn', () => {
    // About how many orders arrive in 5 minutes (none skipped).
    let n = 1, at = 0;
    const cfg = mk().cfg;
    while ((at += orderGap(cfg, at)) < c.kitchenMs) n++;
    const best = n * (c.points.double + c.tipMax);
    for (let size = 2; size <= 6; size++) {
      const [a, b, s3] = c.starTargets[size];
      const [pa] = c.starTargets[size - 1];
      expect(a).toBeLessThan(b);
      expect(b).toBeLessThan(s3);
      expect(a).toBeGreaterThanOrEqual(pa);
      expect(s3).toBeLessThan(best * 0.6);
    }
  });
});

function fill(r: RecipeId) {
  return { bean: r !== 'sesame', sesame: r !== 'bean' };
}

describe('washing up (served plates come back dirty)', () => {
  /** A served sesame order; returns the state right after serving and the time. */
  function served(): [Kitchen, number] {
    let s = mk();
    s.orders = [{ id: 0, recipe: 'sesame', at: 0, until: 999_999 }];
    s = ok(s, grab('A', L), 100);
    s.held.A = { id: s.held.A.id, k: 'dish', sesame: true }; // pretend it was cooked
    s = ok(s, grab('A', O), 200);
    return [s, 200];
  }

  it('the plate stack starts with a few plates; taking one leaves fewer, putting it back adds one', () => {
    let s = mk();
    expect(s.plates).toBe(c.plates);
    s = ok(s, grab('A', L), 100);
    expect(s.plates).toBe(c.plates - 1);
    s = ok(s, grab('A', L), 200);
    expect(s.plates).toBe(c.plates);
  });

  it('a served plate comes back dirty after dirtyReturnMs, onto the dirty-plate spot', () => {
    let [s, t] = served();
    expect(s.plates).toBe(c.plates - 1);
    expect(settle(s, t + c.dirtyReturnMs - 1).dirty).toBe(0);
    s = settle(s, t + c.dirtyReturnMs);
    expect(s.dirty).toBe(1);
    expect(s.returns).toEqual([]);
    expect(totalPlates(s)).toBe(c.plates);
  });

  it('take it, put it in the sink, wash it: the clean plate goes back on the stack', () => {
    let [s, t] = served();
    t += c.dirtyReturnMs;
    s = ok(s, grab('B', R), t);
    expect(s.held.B).toMatchObject({ k: 'dirty' });
    expect(s.dirty).toBe(0);
    s = ok(s, grab('B', W), t + 100);
    expect(s.tiles[W]).toMatchObject({ k: 'dirty' });
    s = ok(s, work('B', W), t + 200);
    expect(workProgress(s.cfg, 'W', s.tiles[W], t + 200 + c.washMs / 2)).toBeCloseTo(0.5);
    expect(settle(s, t + 200 + c.washMs - 1).tiles[W]).toBeDefined();
    s = settle(s, t + 200 + c.washMs);
    expect(s.tiles[W]).toBeUndefined();
    expect(s.plates).toBe(c.plates);
    expect(s.washed).toBe(1);
    expect(totalPlates(s)).toBe(c.plates);
  });

  it('washing pauses and resumes like kneading (anyone can finish)', () => {
    let s = mk();
    s.plates = c.plates - 1;
    s.tiles[W] = { id: 'd1', k: 'dirty' };
    s = ok(s, work('A', W), 1000);
    s = ok(s, { type: 'stopWork', by: 'A' }, 1000 + c.washMs / 2);
    s = settle(s, 30_000);
    expect(s.tiles[W]).toMatchObject({ k: 'dirty', work: c.washMs / 2 });
    s = ok(s, work('B', W), 30_000);
    s = settle(s, 30_000 + c.washMs / 2);
    expect(s.tiles[W]).toBeUndefined();
    expect(s.plates).toBe(c.plates);
  });

  it('a dirty plate can sit on a counter or go back on the dirty spot', () => {
    let s = mk();
    s.dirty = 1;
    s = ok(s, grab('A', R), 100);
    s = ok(s, grab('A', C1), 200);
    expect(s.tiles[C1]).toMatchObject({ k: 'dirty' });
    s = ok(s, grab('A', C1), 300);
    s = ok(s, grab('A', R), 400); // put back
    expect(s.dirty).toBe(1);
    expect(s.held.A).toBeUndefined();
  });

  it('all plates in use: nobody can take one until a plate is washed', () => {
    let s = mk();
    for (const p of ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, c.plates)) s = ok(s, grab(p, L), 100);
    expect(s.plates).toBe(0);
    refused(s, grab('Z', L), 200, 'noPlates');
  });

  it('two players taking the last dirty plate: exactly one gets it', () => {
    let s = mk();
    s.dirty = 1;
    s = ok(s, grab('A', R), 100);
    refused(s, grab('B', R), 100, 'noDirty');
  });

  it('several served plates come back in order', () => {
    let s = mk();
    s.plates = 1;
    s.returns = [5000, 3000];
    s = settle(s, 3000);
    expect(s.dirty).toBe(1);
    expect(s.returns).toEqual([5000]);
    s = settle(s, 5000);
    expect(s.dirty).toBe(2);
    expect(totalPlates(s)).toBe(3);
  });
});

describe('disconnecting while holding something', () => {
  it('goes on the nearest free counter, once', () => {
    let s = mk();
    s.held.A = { id: 'x1', k: 'sesame' };
    s = ok(s, { type: 'drop', by: 'A', near: '6_5' }, 100);
    expect(s.held.A).toBeUndefined();
    expect(s.tiles['4_6']?.id).toBe('x1'); // the counter next to the sink (the sink and dirty spot are not counters)
    // Several phones may send it: the second does nothing.
    const r = applyAction(s, { type: 'drop', by: 'A', near: '6_5' }, 110);
    expect(r.ok).toBe(false);
  });
  it('no free counter: the overflow floor spot, and anyone can grab it', () => {
    let s = mk();
    let n = 0;
    const m = createKitchen({ content: c, seed: 'x', players: 1, kitchenMs: 1000 }).cfg.map;
    m.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'C') s.tiles[`${x}_${y}`] = { id: `f${n++}`, k: 'sesame' }; }));
    s.held.A = { id: 'b1', k: 'dish', bean: true };
    s = ok(s, { type: 'drop', by: 'A', near: '1_1' }, 100);
    expect(s.floor.map((i) => i.id)).toEqual(['b1']);
    const g = planGrab(s, 'B', s.cfg.overflow, 200);
    expect(g.verb).toBe('take');
    s = ok(s, grab('B', s.cfg.overflow), 200);
    expect(s.held.B.id).toBe('b1');
    expect(s.floor.length).toBe(0);
  });
  it('stops their kneading too', () => {
    let s = mk();
    s.tiles[K1] = { id: 'x1', k: 'dough' };
    s = ok(s, work('A', K1), 0);
    s = ok(s, { type: 'drop', by: 'A', near: '1_1' }, 1000);
    expect(s.tiles[K1].by).toBeUndefined();
    expect(s.tiles[K1].work).toBe(1000);
  });
});

describe('Firebase round trip', () => {
  it('normalize puts back empty lists and objects', () => {
    const s = mk();
    const fb = JSON.parse(JSON.stringify({ ...s, tiles: undefined, pots: undefined, floor: undefined, held: undefined, acts: undefined, log: undefined, returns: undefined }));
    const n = normalize(fb);
    expect(n.tiles).toEqual({});
    expect(n.floor).toEqual([]);
    expect(n.log).toEqual([]);
    expect(n.returns).toEqual([]);
    expect(applyAction(n, grab('A', D), 10).ok).toBe(true);
  });
});

describe('fuzz: hundreds of random actions', () => {
  it('never copies items, never goes below 0 points', () => {
    const tiles: string[] = [];
    const rows = mk().cfg.map;
    rows.forEach((r, y) => [...r].forEach((_ch, x) => tiles.push(`${x}_${y}`)));
    for (let run = 0; run < 6; run++) {
      const rng = makeRng(`fuzz${run}`);
      let s = createKitchen({ content: c, seed: `f${run}`, players: 3, kitchenMs: c.kitchenMs });
      let t = 0;
      let oks = 0;
      for (let i = 0; i < 600; i++) {
        t += rng.int(0, 1500);
        const by = rng.pick(['A', 'B', 'C']);
        const roll = rng.next();
        const a: Action = roll < 0.65 ? grab(by, rng.pick(tiles))
          : roll < 0.85 ? work(by, rng.pick(tiles))
          : roll < 0.93 ? { type: 'stopWork', by }
          : roll < 0.97 ? { type: 'drop', by, near: rng.pick(tiles) }
          : { type: 'devSpoil' };
        const r = applyAction(s, a, Math.min(t, c.kitchenMs - 1));
        if (r.ok) oks++;
        s = settle(r.state, Math.min(t, c.kitchenMs - 1));
        uniqueIds(s);
        expect(s.points).toBeGreaterThanOrEqual(0);
        expect(Object.keys(s.held).length).toBeLessThanOrEqual(3);
        expect(s.orders.length).toBeLessThanOrEqual(c.orders.maxOpen + 1);
        expect(totalPlates(s)).toBe(c.plates); // plates are never made or lost
        expect(s.plates).toBeGreaterThanOrEqual(0);
        expect(s.dirty).toBeGreaterThanOrEqual(0);
      }
      expect(oks).toBeGreaterThan(50);
    }
  });
});

// ---------------------------------------------------------------------------

describe('practice kitchen guide: steps always go knead → filling → cook → plate + serve', () => {
  const pc = practiceContent(c);
  const P = { D: '1_0', K: '2_0', B: '3_0', M: '4_0', S: '5_1', P: '5_2', W: '1_3', R: '2_3', O: '3_3', L: '4_3', X: '0_1' };

  it('the practice map has every station and they can all be reached', () => {
    const s = createKitchen({ content: pc, seed: 'p', players: 1, kitchenMs: 600_000, plan: 'ssss' });
    expect(s.orders).toEqual([expect.objectContaining({ recipe: 'sesame' })]);
    for (const [letter, k] of Object.entries(P)) expect(s.cfg.map[Number(k.split('_')[1])][Number(k.split('_')[0])]).toBe(letter);
  });

  for (const recipe of ['sesame', 'bean', 'double'] as RecipeId[]) {
    it(`${recipe}: following the arrow serves the order and washes the plate`, () => {
      const letter = { bean: 'b', sesame: 's', double: 'd' }[recipe];
      let s = createKitchen({ content: pc, seed: 'p', players: 1, kitchenMs: 600_000, plan: letter.repeat(4) });
      let t = 100;
      const seen: string[] = [];
      const stages: number[] = [];
      for (let i = 0; i < 40; i++) {
        s = settle(s, t);
        const g = nextStep(s, 'me', recipe);
        seen.push(g.step);
        stages.push(g.stage);
        if (g.step === 'done') break;
        if (g.step === 'wait') { t += pc.cookMs; continue; }
        if (g.step === 'waitDirty') { t += pc.dirtyReturnMs; continue; }
        expect(g.tile).not.toBeNull();
        s = ok(s, g.work ? work('me', g.tile!) : grab('me', g.tile!), t);
        t += g.work ? Math.max(pc.kneadMs, pc.mashMs, pc.washMs) + 10 : 300;
      }
      expect(seen[seen.length - 1]).toBe('done');
      expect(s.served).toBe(1);
      expect(s.washed).toBe(1);
      expect(s.plates).toBe(pc.plates); // the washed plate is back on the stack
      expect(seen.slice(-4)).toEqual(['takeDirty', 'toSink', 'wash', 'done']);
      // Stages never go backwards.
      for (let i = 1; i < stages.length; i++) expect(stages[i]).toBeGreaterThanOrEqual(stages[i - 1]);
      expect(seen.slice(0, 4)).toEqual(['dough', 'toBoard', 'knead', recipe === 'bean' ? 'beans' : 'sesame']);
      expect(seen).toContain('plate'); // the plate step is always there
      expect(seen).toContain('takeOut');
      if (recipe !== 'sesame') expect(seen).toContain('mash');
    });
  }

  it('a wrong filling or a burnt bowl points at the trash', () => {
    const s = createKitchen({ content: pc, seed: 'p', players: 1, kitchenMs: 600_000, plan: 'ssss' });
    s.held.me = { id: 'x', k: 'dough', done: true, bean: true };
    expect(nextStep(s, 'me', 'sesame')).toMatchObject({ step: 'trash', tile: P.X });
    s.held.me = { id: 'x', k: 'dish', sesame: true, spoiled: true };
    expect(nextStep(s, 'me', 'sesame')).toMatchObject({ step: 'trash', tile: P.X });
    s.held.me = { id: 'x', k: 'dish' }; // plain
    expect(nextStep(s, 'me', 'sesame')).toMatchObject({ step: 'trash', tile: P.X });
  });
  it('holding kneaded dough that needs a filling: put it down first (hands empty for the crate)', () => {
    const s = createKitchen({ content: pc, seed: 'p', players: 1, kitchenMs: 600_000, plan: 'ssss' });
    s.held.me = { id: 'x', k: 'dough', done: true };
    const g = nextStep(s, 'me', 'sesame');
    expect(g.step).toBe('putDown');
    expect(s.cfg.map[Number(g.tile!.split('_')[1])][Number(g.tile!.split('_')[0])]).toBe('C');
  });
});

describe('opening the kitchen after the tutorial', () => {
  const team = [
    { id: 'a', name: 'A', connected: true },
    { id: 'b', name: 'B', connected: true },
    { id: 'c', name: 'C', connected: false },
  ];
  const T = c.tutorialMs, CD = c.startCountdownMs;

  it('opens at the end of the tutorial unless the team says so', () => {
    expect(openAt({}, T)).toBe(T);
    expect(openAt({ [OPEN_KEY]: 20_000 }, T)).toBe(20_000);
    expect(openAt({ [OPEN_KEY]: T + 50_000 }, T)).toBe(T); // never later
  });
  it('opens early (after a countdown) once every connected teammate is ready', () => {
    expect(proposeOpen(team, {}, 10_000, T, CD)).toBeNull();
    expect(proposeOpen(team, { [readyKey('a')]: true }, 10_000, T, CD)).toBeNull();
    const both = { [readyKey('a')]: true, [readyKey('b')]: true }; // c is offline: not waited for
    expect(readyCount(team, both)).toEqual({ ready: 2, total: 2 });
    expect(proposeOpen(team, both, 10_000, T, CD)).toBe(10_000 + CD);
    expect(proposeOpen(team, { ...both, [OPEN_KEY]: 12_000 }, 10_000, T, CD)).toBeNull(); // already set
    expect(proposeOpen(team, both, T - 1000, T, CD)).toBeNull(); // the tutorial ends sooner anyway
  });
  it('a late, older snapshot never undoes the opening time', () => {
    let cb: (s: Record<string, unknown>) => void = () => {};
    const writes: string[] = [];
    const net = {
      me: { id: 'a', name: 'A', teamId: 't1' }, teammates: team, teams: [], isReporter: true,
      serverNow: () => 0, roundElapsedMs: () => 10_000, sendState: () => {}, onStates: () => () => {},
      setOnce: async (k: string) => { writes.push(k); return true; },
      onShared: (_t: string, f: typeof cb) => { cb = f; return () => {}; },
      updateShared: async () => ({ ok: false, value: null }),
    } as unknown as RoundNet;
    const o = watchOpening(net, T, CD);
    o.start();
    cb({ [readyKey('b')]: true, [OPEN_KEY]: 12_000 });
    cb({ [readyKey('b')]: true }); // older copy arrives late
    expect(o.openAt()).toBe(12_000);
    expect(o.kitchenClock()).toBe(-2000);
    o.markReady();
    expect(writes).toEqual([readyKey('a')]); // open is already set: nobody writes it again
  });
  it('ready keys only use letters, digits, - and _', () => {
    expect(readyKey('ab.c/d')).toBe('ready-ab_c_d');
  });
  it('playMs in game.config = tutorial + kitchen; shorter dev rounds shrink both', () => {
    expect(splitTime(c, T + c.kitchenMs)).toEqual({ tutorialMs: T, kitchenMs: c.kitchenMs, countdownMs: CD });
    const short = splitTime(c, (T + c.kitchenMs) * 0.15);
    expect(short.tutorialMs + short.kitchenMs).toBe(Math.round((T + c.kitchenMs) * 0.15));
    expect(short.tutorialMs).toBeLessThan(T);
  });
});
