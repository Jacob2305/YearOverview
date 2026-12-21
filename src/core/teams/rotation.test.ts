import { describe, expect, it } from 'vitest';
import { holderQueue, passHolder, pickHolder, recordTurn, startRoundHolders } from './rotation';
import type { TeamPlayer, Turns } from './types';

const team = (n: number, prefix = 'p'): TeamPlayer[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i + 1}`, name: `${prefix}${i + 1}`, joinedAt: i, connected: true }));

/** Play `rounds` rounds for one team and return the holder each round. */
function play(members: TeamPlayer[], rounds: number, turns: Turns = {}) {
  const order: string[] = [];
  for (let seq = 0; seq < rounds; seq++) {
    const id = pickHolder(members, turns)!;
    order.push(id);
    turns = recordTurn(turns, id, seq);
  }
  return { order, turns };
}

describe('holder rotation', () => {
  it('gives everyone a turn before anyone repeats', () => {
    for (const size of [1, 2, 3, 4, 5, 6]) {
      const { order } = play(team(size), 12);
      for (let start = 0; start + size <= order.length; start += size) {
        expect(new Set(order.slice(start, start + size)).size).toBe(size);
      }
    }
  });

  it('turn counts never differ by more than 1', () => {
    const { turns } = play(team(5), 12);
    const counts = Object.values(turns).map((t) => t.count);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  it('skips disconnected players, unless nobody is connected', () => {
    const m = team(3);
    m[0].connected = false;
    expect(pickHolder(m, {})).toBe('p2');
    const allOff = m.map((p) => ({ ...p, connected: false }));
    expect(pickHolder(allOff, {})).toBe('p1');
  });

  it('a late joiner gets the next turn', () => {
    let { turns } = play(team(3), 3);
    const withNew = [...team(3), { id: 'late', name: 'late', joinedAt: 99, connected: true }];
    expect(pickHolder(withNew, turns)).toBe('late');
    turns = recordTurn(turns, 'late', 3);
    expect(pickHolder(withNew, turns)).toBe('p1');
  });

  it('a player moved in from another team keeps their turn count', () => {
    const turns: Turns = { mover: { count: 1, last: 0 } };
    const m = [...team(2), { id: 'mover', name: 'mover', joinedAt: 0, connected: true }];
    expect(holderQueue(m, turns).map((p) => p.id)).toEqual(['p1', 'p2', 'mover']);
  });

  it('returns null for an empty team', () => {
    expect(pickHolder([], {})).toBeNull();
  });

  it('starts a round for several uneven teams at once', () => {
    const { holders, turns } = startRoundHolders({ t1: team(4, 'a'), t2: team(3, 'b'), t3: [] }, {}, 0);
    expect(holders).toEqual({ t1: 'a1', t2: 'b1' });
    expect(turns.a1.count).toBe(1);
    expect(turns.b1.count).toBe(1);
  });
});

describe('pass to next person', () => {
  it('passes to the next in line, and the passer keeps their chance', () => {
    const m = team(4);
    let turns = recordTurn({}, 'p1', 0);
    const r = passHolder({ members: m, turns, current: 'p1', passedThisRound: [], seq: 0, passCountsAsTurn: false });
    expect(r.holder).toBe('p2');
    expect(r.turns.p1.count).toBe(0);
    expect(r.turns.p2.count).toBe(1);
    turns = r.turns;
    // Next round should not go straight back to the passer... but they are still owed a turn
    const { order } = play(m, 3, turns);
    expect(order).toContain('p1');
  });

  it('does not bounce back to someone who already passed this round', () => {
    const m = team(3);
    let turns = recordTurn({}, 'p1', 0);
    const a = passHolder({ members: m, turns, current: 'p1', passedThisRound: [], seq: 0, passCountsAsTurn: false });
    const b = passHolder({ members: m, turns: a.turns, current: a.holder, passedThisRound: a.passedThisRound, seq: 0, passCountsAsTurn: false });
    expect(b.holder).toBe('p3');
    // Everyone passed: goes to someone other than the current holder
    const c = passHolder({ members: m, turns: b.turns, current: 'p3', passedThisRound: b.passedThisRound, seq: 0, passCountsAsTurn: false });
    expect(c.holder).not.toBe('p3');
  });

  it('with passCountsAsTurn the passer keeps the turn on record', () => {
    const r = passHolder({ members: team(2), turns: recordTurn({}, 'p1', 0), current: 'p1', passedThisRound: [], seq: 0, passCountsAsTurn: true });
    expect(r.turns.p1.count).toBe(1);
    expect(r.holder).toBe('p2');
  });

  it('a team of one keeps the phone', () => {
    const r = passHolder({ members: team(1), turns: recordTurn({}, 'p1', 0), current: 'p1', passedThisRound: [], seq: 0, passCountsAsTurn: false });
    expect(r.holder).toBe('p1');
    expect(r.turns.p1.count).toBe(1);
  });
});
