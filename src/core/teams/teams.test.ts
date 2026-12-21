import { describe, expect, it } from 'vitest';
import {
  addToSmallestTeam, emptyTeams, makeTeams, membersOf, movePlayer, removePlayer,
  shuffleIntoTeams, teamCountFor, teamSizes, unassigned,
} from './teams';
import type { TeamPlayer } from './types';

const styles = [
  { name: 'A', color: '#f00', symbol: 'a' },
  { name: 'B', color: '#0f0', symbol: 'b' },
];

function seeded(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

describe('teamCountFor', () => {
  it.each([
    [0, 0], [1, 1], [3, 1], [4, 2], [5, 2], [8, 2], [9, 2], [10, 3], [13, 3], [16, 4], [17, 4], [18, 5], [30, 8],
  ])('%i players -> %i teams', (players, teams) => {
    expect(teamCountFor(players, 4, 2)).toBe(teams);
  });

  it('never makes teams smaller than the minimum when it can avoid it', () => {
    for (let n = 2; n <= 50; n++) {
      const count = teamCountFor(n, 4, 3);
      if (n >= 3) expect(Math.floor(n / count)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('makeTeams', () => {
  it('uses configured styles, then falls back to numbered teams', () => {
    const teams = makeTeams(3, styles);
    expect(teams.map((t) => t.name)).toEqual(['A', 'B', 'Team 3']);
    expect(new Set(teams.map((t) => t.id)).size).toBe(3);
  });
});

describe('shuffleIntoTeams', () => {
  it('assigns everyone and keeps sizes within 1 (uneven teams)', () => {
    for (const n of [5, 7, 9, 10, 11, 13, 23]) {
      const teams = makeTeams(teamCountFor(n, 4, 2), styles);
      const a = shuffleIntoTeams(ids(n), teams, seeded(n));
      expect(Object.keys(a)).toHaveLength(n);
      const sizes = Object.values(teamSizes(a, teams));
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    }
  });

  it('is random but repeatable with the same random source', () => {
    const teams = makeTeams(3, styles);
    expect(shuffleIntoTeams(ids(12), teams, seeded(7))).toEqual(shuffleIntoTeams(ids(12), teams, seeded(7)));
    expect(shuffleIntoTeams(ids(12), teams, seeded(7))).not.toEqual(shuffleIntoTeams(ids(12), teams, seeded(8)));
  });

  it('handles no teams', () => {
    expect(shuffleIntoTeams(ids(3), [])).toEqual({});
  });
});

describe('moving, leaving and joining late', () => {
  const teams = makeTeams(2, styles);
  const players: TeamPlayer[] = ids(5).map((id, i) => ({ id, name: id, joinedAt: i, connected: true }));

  it('moves a player without changing anyone else', () => {
    const a = { p1: 't1', p2: 't1', p3: 't2' };
    expect(movePlayer(a, 'p1', 't2')).toEqual({ p1: 't2', p2: 't1', p3: 't2' });
    expect(a.p1).toBe('t1'); // original untouched
  });

  it('removes a player who left', () => {
    expect(removePlayer({ p1: 't1', p2: 't2' }, 'p1')).toEqual({ p2: 't2' });
  });

  it('puts a late joiner on the smallest team', () => {
    expect(addToSmallestTeam({ p1: 't1', p2: 't1', p3: 't2' }, 'p4', teams).p4).toBe('t2');
    expect(addToSmallestTeam({}, 'p4', teams).p4).toBe('t1');
  });

  it('lists members in join order, unassigned players and empty teams', () => {
    const a = { p3: 't1', p1: 't1', p2: 't1' };
    expect(membersOf(a, 't1', players).map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    expect(unassigned(a, players).map((p) => p.id)).toEqual(['p4', 'p5']);
    expect(emptyTeams(a, teams).map((t) => t.id)).toEqual(['t2']);
  });
});
