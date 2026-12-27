import { describe, expect, it } from 'vitest';
import { makeRng } from '../../../ui/rng';
import { content, type Team } from '../content';
import {
  bestCall, callerOf, callerSeat, callName, colorsOf, couchCount, derangement, emptySeat, isWon, leftOf, makeSetup,
  minTurns, solve, type CouchState,
} from './couch';

const cfg = content.couch;
const setup = (seed: string) => makeSetup(seed, cfg.namePool.length, cfg);

describe('4 on a Couch rules', () => {
  it('name pool: owner list, no duplicates', () => {
    expect(cfg.namePool).toHaveLength(27);
    expect(new Set(cfg.namePool).size).toBe(27);
    expect(cfg.people % 2).toBe(0);
    expect(cfg.people / 2).toBeGreaterThanOrEqual(cfg.couchSize);
  });

  it('derangement never leaves anyone with their own name', () => {
    for (let i = 0; i < 300; i++) {
      const d = derangement(10, makeRng(`d${i}`));
      expect([...d].sort((a, b) => a - b)).toEqual([...Array(10).keys()]);
      d.forEach((v, j) => expect(v).not.toBe(j));
    }
  });

  it('setup: alternating teams, empty seat right of the couch, same seed = same circle', () => {
    const s = setup('abc:me');
    expect(s.start.seats).toHaveLength(cfg.people + 1);
    expect(emptySeat(s.start)).toBe(cfg.couchSize);
    expect(s.teams.every((t, i) => i === 0 || t !== s.teams[i - 1])).toBe(true);
    expect(new Set(s.pool).size).toBe(cfg.people);
    s.start.names.forEach((v, i) => expect(v).not.toBe(i));
    expect(setup('abc:me')).toEqual(s);
    expect(setup('abc:you')).not.toEqual(s);
  });

  it('the caller is left of the empty seat, wrapping around the circle', () => {
    expect(leftOf(0, 11)).toBe(10);
    expect(leftOf(4, 11)).toBe(3);
    const s: CouchState = { seats: [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9], names: [1, 0, 3, 2, 5, 4, 7, 6, 9, 8] };
    expect(callerSeat(s)).toBe(10);
    expect(callerOf(s)).toBe(9);
  });

  it('a call moves the name holder into the empty seat and swaps names with the caller', () => {
    const s = setup('move').start; // empty at 4, caller = person in seat 3
    const caller = callerOf(s);
    const name = s.names[7]; // person 7's secret name
    const r = callName(s, name);
    if (!r.ok) throw new Error('should move');
    expect(r.mover).toBe(7);
    expect(r.to).toBe(4);
    expect(r.next.seats[4]).toBe(7);
    expect(r.next.seats[r.from]).toBe(-1);
    expect(r.next.names[caller]).toBe(name);
    expect(r.next.names[7]).toBe(s.names[caller]);
    // everyone else keeps their name, and names stay a permutation
    r.next.names.forEach((v, p) => { if (p !== caller && p !== 7) expect(v).toBe(s.names[p]); });
    expect([...r.next.names].sort((a, b) => a - b)).toEqual([...Array(10).keys()]);
    // next caller is left of the new empty seat
    expect(callerSeat(r.next)).toBe(leftOf(r.from, 11));
  });

  it('calling the caller’s own name is refused', () => {
    const s = setup('self').start;
    expect(callName(s, s.names[callerOf(s)])).toEqual({ ok: false, reason: 'self' });
  });

  it('win check', () => {
    const teams: Team[] = ['r', 'r', 'r', 'r', 'b', 'b', 'b', 'b', 'r', 'b'];
    const s: CouchState = { seats: [0, 1, 2, 3, -1, 4, 5, 6, 7, 8, 9], names: [] };
    expect(isWon(s, teams, 'r', 4)).toBe(true);
    expect(isWon(s, teams, 'b', 4)).toBe(false);
    expect(couchCount(s, teams, 'b', 4)).toBe(0);
    const t: CouchState = { seats: [0, 1, -1, 3, 2, 4, 5, 6, 7, 8, 9], names: [] };
    expect(isWon(t, teams, 'r', 4)).toBe(false); // an empty couch seat is not a win
  });

  it('every start is not won and is solvable (200 seeds), min turns recorded', () => {
    const counts: Record<string, number> = {};
    for (let i = 0; i < 200; i++) {
      const s = setup(`seed${i}:player`);
      for (const team of ['r', 'b'] as Team[]) {
        expect(isWon(s.start, s.teams, team, cfg.couchSize)).toBe(false);
        const path = solve(colorsOf(s.start, s.teams), team, cfg.couchSize);
        expect(path).not.toBeNull();
        counts[path!.length] = (counts[path!.length] ?? 0) + 1;
      }
    }
    console.log('[ywc] min turns over 200 seeds × 2 teams:', counts);
    expect(Object.keys(counts).length).toBeGreaterThan(0);
  });

  it('a bot that always makes the best call wins in exactly the minimum turns', () => {
    for (let i = 0; i < 50; i++) {
      const su = setup(`bot${i}`);
      const team: Team = i % 2 ? 'r' : 'b';
      let s = su.start;
      const min = minTurns(s, su.teams, team, cfg.couchSize);
      let turns = 0;
      for (let call = bestCall(s, su.teams, team, cfg.couchSize); call != null; call = bestCall(s, su.teams, team, cfg.couchSize)) {
        const r = callName(s, call);
        if (!r.ok) throw new Error('bad call');
        s = r.next;
        turns++;
      }
      expect(isWon(s, su.teams, team, cfg.couchSize)).toBe(true);
      expect(turns).toBe(min);
    }
  });

  it('random calls never get stuck: a win is always still reachable', () => {
    const su = setup('random');
    const rng = makeRng('r');
    let s = su.start;
    for (let i = 0; i < 200; i++) {
      const r = callName(s, rng.int(0, 9));
      if (r.ok) s = r.next;
      expect(minTurns(s, su.teams, 'r', 4)).toBeLessThan(99);
    }
  });
});
