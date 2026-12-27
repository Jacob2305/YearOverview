import { describe, expect, it } from 'vitest';
import { content } from '../content';
import { makeSetup } from './couch';
import { circleSeed, couchPoints, teamColour, everyoneDone, finalResult, newerRecord, playerScore, saveRecord, statusOf, teamRows, teamScore, themePoints } from './round';

const c = content;
const s = c.scoring;
const won = (turns: number, min: number) => saveRecord(null, 'A', { s1: 0, t: 'r', seats: [0], names: [0], turns, min, done: 1, won: 1, cc: 4 });

describe('scoring', () => {
  it('section 1 points by help used', () => {
    expect(themePoints(-1, s)).toBe(0);
    expect(themePoints(0, s)).toBe(s.themePoints);
    expect(themePoints(1, s)).toBe(s.themeWithHintPoints);
    expect(themePoints(2, s)).toBe(s.themeShownPoints);
  });
  it('section 2: full within free turns, then less, never under the floor', () => {
    expect(couchPoints(won(4, 4), s)).toBe(s.couchPoints);
    expect(couchPoints(won(4 + s.freeTurns, 4), s)).toBe(s.couchPoints);
    expect(couchPoints(won(4 + s.freeTurns + 1, 4), s)).toBe(s.couchPoints - s.pointsPerExtraTurn);
    expect(couchPoints(won(80, 4), s)).toBe(s.couchFloorPoints);
    const stuck = saveRecord(null, 'A', { s1: 0, done: 1, cc: 3 });
    expect(couchPoints(stuck, s)).toBe(3 * s.unfinishedPerCouchSeat);
  });
  it('perfect player = 100', () => {
    expect(playerScore(won(4, 4), c)).toBe(100);
  });
  it('records: newest wins, no undefined values', () => {
    const a = saveRecord(null, 'A', { s1: 0 });
    const b = saveRecord(a, 'A', { t: 'b', seats: undefined });
    expect(newerRecord(a, b)).toBe(b);
    expect(newerRecord(b, a)).toBe(b);
    expect(Object.values(b).includes(undefined)).toBe(false);
    expect(statusOf(null)).toBe('theme');
    expect(statusOf(a)).toBe('team');
    expect(statusOf(won(5, 4))).toBe('done');
  });
  it('team: average of players, done when every online player is done', () => {
    const shared = { 'y-a': won(4, 4), 'y-b': saveRecord(null, 'B', { s1: 2 }) };
    const mates = [{ id: 'a', name: 'Amy', connected: true }, { id: 'b', name: 'Ben', connected: true }];
    let rows = teamRows(shared, mates, c);
    expect(teamScore(rows)).toBe(Math.round((100 + s.themeShownPoints) / 2));
    expect(everyoneDone(rows)).toBe(false);
    rows = teamRows(shared, [mates[0], { ...mates[1], connected: false }], c);
    expect(everyoneDone(rows)).toBe(true); // Ben went offline
    const r = finalResult(rows);
    expect(r.score).toBe(teamScore(rows)); // Ben still counts (he played)
    expect(r.stats?.bestTurns).toBe(4);
    expect(r.detail).toContain('1/2 done');
  });
  it('one circle per team, the leader\'s colour', () => {
    const a = makeSetup(circleSeed('s1', 't1'), c.couch.namePool.length, c.couch);
    const b = makeSetup(circleSeed('s1', 't1'), c.couch.namePool.length, c.couch);
    expect(b).toEqual(a); // every teammate gets the same secret names
    expect(teamColour({})).toBe(null);
    expect(teamColour({ colour: 'b' })).toBe('b');
    expect(teamColour({ colour: 'x' })).toBe(null);
  });
});
