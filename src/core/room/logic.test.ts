import { describe, expect, it } from 'vitest';
import { getPlan, lettersSoFar, checkConfig } from '../plan';
import { gameConfig } from '../../config/game.config';
import {
  allTeamsDone, buildAddTime, buildNextPhase, buildPause, buildResume, buildSkipRound, buildStartRound, timeLeftMs,
} from './logic';
import { normalizeRoom, type Room, type RoomState } from './types';

const plan = getPlan();

function makeRoom(over: Partial<RoomState> = {}): Room {
  return normalizeRoom({
    meta: { hostUid: 'h', createdAt: 0, seed: 's', timerFactor: 1 },
    state: { phase: 'lobby', roundIndex: 0, roundId: null, attempt: 0, endsAt: null, pausedLeftMs: null, durationMs: 0, skipped: false, autoAdvance: true, ...over },
    players: { a: { name: 'A', joinedAt: 1, connected: true }, b: { name: 'B', joinedAt: 2, connected: true }, c: { name: 'C', joinedAt: 3, connected: true } },
    teams: { t1: { id: 't1', name: 'One', color: '#f00', symbol: '1' }, t2: { id: 't2', name: 'Two', color: '#0f0', symbol: '2' }, t3: { id: 't3', name: 'Empty', color: '#00f', symbol: '3' } },
    assign: { a: 't1', b: 't1', c: 't2' },
  })!;
}

/** Apply a multi-path update to a plain object (enough for these tests). */
function apply(room: Room, u: Record<string, unknown> | null): Room {
  const out = structuredClone(room) as any;
  for (const [path, value] of Object.entries(u ?? {})) {
    const keys = path.split('/');
    let o = out;
    for (const k of keys.slice(0, -1)) o = o[k] ??= {};
    if (value === null) delete o[keys.at(-1)!]; else o[keys.at(-1)!] = value;
  }
  return normalizeRoom(out)!;
}

describe('phases', () => {
  it('goes lobby -> intro -> playing -> results -> next intro ... -> final -> end', () => {
    let room = makeRoom();
    const seen: string[] = [];
    for (let i = 0; i < plan.length * 3 + 2; i++) {
      room = apply(room, buildNextPhase(room, plan, 1000, 5000));
      seen.push(room.state.phase);
    }
    expect(seen.slice(0, 4)).toEqual(['intro', 'playing', 'results', 'intro']);
    expect(seen.at(-2)).toBe('final');
    expect(seen.at(-1)).toBe('end');
    expect(buildNextPhase(room, plan, 0, 0)).toBeNull();
  });

  it('picks holders only for teams with players, and clears old submissions', () => {
    const room = makeRoom();
    room.subs[plan[0].slot.id] = { t1: { by: 'a', at: 0, score: 50, done: true } };
    const next = apply(room, buildStartRound(room, plan, 0, 0));
    expect(Object.keys(next.holders).sort()).toEqual(['t1', 't2']);
    expect(next.subs[plan[0].slot.id]).toBeUndefined();
  });

  it('skip goes to results with the round marked skipped', () => {
    let room = apply(makeRoom(), buildNextPhase(makeRoom(), plan, 0, 0));
    room = apply(room, buildSkipRound(room, plan, 0));
    expect(room.state.phase).toBe('results');
    expect(room.state.skipped).toBe(true);
  });
});

describe('timer', () => {
  it('pauses, resumes and adds time', () => {
    let room = makeRoom({ phase: 'playing', endsAt: 10_000, durationMs: 10_000 });
    expect(timeLeftMs(room.state, 4000)).toBe(6000);
    room = apply(room, buildPause(room, 4000));
    expect(timeLeftMs(room.state, 99_999)).toBe(6000); // frozen
    room = apply(room, buildAddTime(room, 30_000));
    expect(timeLeftMs(room.state, 0)).toBe(36_000);
    room = apply(room, buildResume(room, 50_000));
    expect(timeLeftMs(room.state, 50_000)).toBe(36_000);
    expect(room.state.durationMs).toBe(40_000);
  });

  it('never goes below zero', () => {
    expect(timeLeftMs(makeRoom({ endsAt: 1 }).state, 5)).toBe(0);
  });
});

describe('allTeamsDone', () => {
  it('ignores empty teams', () => {
    const room = makeRoom({ phase: 'playing', roundId: 'r' });
    room.subs.r = { t1: { by: 'a', at: 0, done: true } };
    expect(allTeamsDone(room)).toBe(false);
    room.subs.r.t2 = { by: 'c', at: 0, done: true };
    expect(allTeamsDone(room)).toBe(true);
  });
});

describe('letters and config', () => {
  it('hands out letters as rounds finish, even skipped ones', () => {
    expect(lettersSoFar(plan, 'lobby', 0)).toEqual([]);
    expect(lettersSoFar(plan, 'results', 0)).toEqual([plan[0].slot.letter].filter(Boolean));
    expect(lettersSoFar(plan, 'final', 0).join('').length).toBe(gameConfig.final.word.length);
  });

  it('the shipped config is valid (letters spell the final word)', () => {
    expect(checkConfig()).toEqual([]);
  });
});
