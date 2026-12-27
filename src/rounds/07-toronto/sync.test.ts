import { describe, expect, it } from 'vitest';
import { createFakeNet } from '../../ui/fakeNet';
import { readTurn, turnKey } from './logic/cards';
import { makePlan, readPlan } from './logic/turns';
import { PLAN_KEY, savePlan, sendAction, sendSkip } from './sync';

function team() {
  const members = [{ id: 'g', name: 'Emily', connected: true }, { id: 'j', name: 'Josh', connected: true }, { id: 'x', name: 'Sam', connected: true }];
  const fake = createFakeNet({ teams: [{ id: 't1', name: 'One', color: '#f00', symbol: '1', members }] });
  return { fake, members, guesser: fake.netFor('g'), judge: fake.netFor('j') };
}

describe('sync over a RoundNet', () => {
  it('judge buttons and tilt on the same card count once', async () => {
    const { guesser, judge } = team();
    const [a, b] = await Promise.all([
      sendAction(judge, { turn: 0, card: 0, kind: 'got' }, 'open'),
      sendAction(guesser, { turn: 0, card: 0, kind: 'pass' }, 'open'),
    ]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    let shared: Record<string, unknown> = {};
    judge.onShared('t1', (s) => { shared = s; });
    expect(readTurn(shared[turnKey(0)])).toEqual({ v: 1, c: 1, r: { 0: 'g' } });
  });

  it('the first saved plan wins, and skip swaps the guesser for everyone', async () => {
    const { guesser, judge, members } = team();
    const p1 = makePlan(['g', 'j', 'x'], { g: 'Emily', j: 'Josh', x: 'Sam' }, 3);
    expect(await savePlan(guesser, p1)).toBe(true);
    expect(await savePlan(judge, makePlan(['x', 'j', 'g'], {}, 3))).toBe(false);
    const r = await sendSkip(guesser, p1, 0, 'g', members);
    expect(r.ok).toBe(true);
    let shared: Record<string, unknown> = {};
    judge.onShared('t1', (s) => { shared = s; });
    expect(readPlan(shared[PLAN_KEY])?.seq).toEqual(['j', 'g', 'x']);
    // Someone who is not the guesser of that turn cannot skip it.
    expect((await sendSkip(judge, p1, 0, 'x', members)).ok).toBe(false);
  });
});
