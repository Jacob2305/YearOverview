import { describe, expect, it } from 'vitest';
import { getPlan, checkConfig, roundPlayMs, type PlannedRound } from '../plan';
import { gameConfig } from '../../config/game.config';
import {
  actingLeader, activeTeamSizes, allTeamsDone, buildAddTime, buildMovePlayer, buildPause, buildPauseAll, buildReplayRound,
  buildReporterFailover, buildResume, buildResumeAll, buildSetLeader, buildSkipRound, buildStartGame, buildTeamAuto,
  buildTeamNext, leaderStarted, stepKey, stopStatus, teamDone, teamLeader, teamTaps, timeLeftMs,
  buildAddTeam, buildBackToTrail, buildDeleteTeam, buildEndGame, buildKickPlayer, buildMarkDone, buildMarkOffline,
  buildRenamePlayer, buildRenameTeam, buildReopenGame, buildResetToLobby, buildSendToStop, buildSetAdjust,
  buildSetRoundScore, buildSetTimerFactor, buildStartStopNow, buildTeamRequests, buildAssignLateJoiners, buildStartPersonalRoom, scoredStops, replayRequest, backKey, skipKey, nextAttempt, playerStatus, countedSubs, replayKey, buildReplayAfterEnd,
} from './logic';
import { teamTotals } from '../scoring';
import { normalizeRoom, type Room } from './types';

const plan = getPlan();
const AUTO = { graceMs: 2500, scoreInLongEnough: false };

function makeRoom(): Room {
  return normalizeRoom({
    meta: { hostUid: 'h', createdAt: 0, seed: 's', timerFactor: 1 },
    state: { phase: 'lobby', autoAdvance: true },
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

/** The host pressed Start: every team is on the trail at stop 1. */
function onTrail(p: PlannedRound[] = plan): Room {
  const room = makeRoom();
  return apply(room, buildStartGame(room, p));
}

/** A team's acting leader taps Start on the trail, and the engine moves it to the intro. */
function leaderStarts(room: Room, teamId: string, p: PlannedRound[] = plan): Room {
  room = apply(room, { [`go/${actingLeader(room, teamId)}`]: stepKey(room.teamState[teamId]) });
  return apply(room, buildTeamAuto(room, p, teamId, 0, AUTO));
}

/** Every team started its first stop: round 1's intro. */
function started(p: PlannedRound[] = plan): Room {
  let room = onTrail(p);
  for (const t of ['t1', 't2']) room = leaderStarts(room, t, p);
  return room;
}

/** Every connected member of a team taps for the team's current step. */
function tapAll(room: Room, teamId: string): Room {
  const key = stepKey(room.teamState[teamId])!;
  const u: Record<string, unknown> = {};
  for (const [uid, t] of Object.entries(room.assign)) if (t === teamId) u[`go/${uid}`] = key;
  return apply(room, u);
}

/** Both teams tapped "I'm ready": round 1 is playing. */
function playingRoom(): Room {
  let room = started();
  for (const t of ['t1', 't2']) {
    room = tapAll(room, t);
    room = apply(room, buildTeamAuto(room, plan, t, 0, AUTO));
  }
  return room;
}

describe('start and the trail', () => {
  it('every team with players starts on the trail at stop 1', () => {
    const room = onTrail();
    expect(room.state.phase).toBe('game');
    expect(Object.keys(room.teamState).sort()).toEqual(['t1', 't2']); // t3 is empty
    expect(room.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 0, roundId: plan[0].slot.id, endsAt: null });
    expect(stepKey(room.teamState.t1)).toBe(`${plan[0].slot.id}:0:trail`);
  });

  it('the team moves into the intro only when its acting leader taps Start', () => {
    let room = onTrail();
    expect(buildTeamAuto(room, plan, 't1', 0, AUTO)).toBeNull();
    room = apply(room, { 'go/b': stepKey(room.teamState.t1) }); // b is not the leader
    expect(leaderStarted(room, 't1')).toBe(false);
    expect(buildTeamAuto(room, plan, 't1', 0, AUTO)).toBeNull();
    room = apply(room, { 'go/a': stepKey(room.teamState.t1) }); // a joined first: the default leader
    expect(leaderStarted(room, 't1')).toBe(true);
    room = apply(room, buildTeamAuto(room, plan, 't1', 0, AUTO));
    expect(room.teamState.t1).toMatchObject({ phase: 'intro', roundIndex: 0, roundId: plan[0].slot.id, endsAt: null });
    expect(room.holders.t1).toBeDefined();
    expect(room.teamState.t2.phase).toBe('trail'); // the other team is not affected
  });

  it('host "Start now" also moves a team from the trail to the intro', () => {
    const room = onTrail();
    expect(apply(room, buildTeamNext(room, plan, 't2', 0)).teamState.t2.phase).toBe('intro');
  });

  it('clears an old score of the round when a team starts it', () => {
    let room = onTrail();
    room.subs[plan[0].slot.id] = { t1: { by: 'a', at: 0, score: 50, done: true } };
    room = leaderStarts(room, 't1');
    expect(room.subs[plan[0].slot.id]?.t1).toBeUndefined();
  });

  it('stops: done ones can be opened again, the current one is open, later ones are locked', () => {
    const ts = { ...onTrail().teamState.t1, roundIndex: 2 };
    expect([0, 1, 2, 3].map((i) => stopStatus(ts, i))).toEqual(['done', 'done', 'current', 'locked']);
    expect(stopStatus({ ...ts, phase: 'playing' }, 2)).toBe('current');
    expect(stopStatus({ ...ts, phase: 'results' }, 2)).toBe('done');
    expect(stopStatus({ ...ts, phase: 'results' }, 3)).toBe('locked');
    expect(stopStatus({ ...ts, phase: 'done', roundIndex: plan.length }, plan.length - 1)).toBe('done');
    expect([0, 1].map((i) => stopStatus(undefined, i))).toEqual(['current', 'locked']); // lobby
  });
});

describe('team leader', () => {
  it('default leader is the first to join; the host can pick another', () => {
    let room = onTrail();
    expect(teamLeader(room, 't1')).toBe('a');
    room = apply(room, buildSetLeader('t1', 'b'));
    expect(teamLeader(room, 't1')).toBe('b');
    expect(actingLeader(room, 't1')).toBe('b');
    // Only b's tap counts now.
    room = apply(room, { 'go/a': stepKey(room.teamState.t1) });
    expect(leaderStarted(room, 't1')).toBe(false);
  });

  it('an offline leader is replaced by the next connected teammate; nobody online = no leader', () => {
    let room = apply(onTrail(), { 'players/a/connected': false });
    expect(teamLeader(room, 't1')).toBe('a'); // still the leader (shown with 👑)
    expect(actingLeader(room, 't1')).toBe('b'); // but b acts for them
    room = apply(room, { 'go/b': stepKey(room.teamState.t1) });
    expect(leaderStarted(room, 't1')).toBe(true);
    room = apply(room, { 'players/b/connected': false });
    expect(actingLeader(room, 't1')).toBeNull();
    expect(buildTeamAuto(room, plan, 't1', 0, AUTO)).toBeNull();
  });

  it('the next connected teammate goes round from the picked leader', () => {
    let room = apply(makeRoom(), { 'players/d': { name: 'D', joinedAt: 4, connected: true }, 'assign/d': 't1' });
    room = apply(room, { ...buildSetLeader('t1', 'b'), 'players/b/connected': false });
    expect(actingLeader(room, 't1')).toBe('d'); // after b comes d, then (round) a
    room = apply(room, { 'players/d/connected': false });
    expect(actingLeader(room, 't1')).toBe('a');
  });

  it('a picked leader who moved to another team no longer leads the old one', () => {
    let room = apply(onTrail(), buildSetLeader('t1', 'b'));
    room = apply(room, buildMovePlayer(room, 'b', 't2', false));
    expect(teamLeader(room, 't1')).toBe('a');
  });
});

describe("I'm ready (per team)", () => {
  it('a team starts playing only when every connected member tapped', () => {
    let room = started();
    expect(buildTeamAuto(room, plan, 't1', 0, AUTO)).toBeNull();
    room = apply(room, { 'go/a': stepKey(room.teamState.t1) });
    expect(teamTaps(room, 't1')).toMatchObject({ ready: 1, total: 2, waitingFor: ['B'], all: false });
    expect(buildTeamAuto(room, plan, 't1', 0, AUTO)).toBeNull();
    room = apply(room, { 'go/b': stepKey(room.teamState.t1) });
    room = apply(room, buildTeamAuto(room, plan, 't1', 1000, AUTO));
    expect(room.teamState.t1.phase).toBe('playing');
    expect(room.teamState.t1.endsAt).toBe(1000 + plan[0].playMs);
    expect(room.teamState.t2.phase).toBe('intro'); // the other team is not affected
  });

  it('the leader (a) may press Start once everyone else is ready', () => {
    let room = started();
    expect(teamTaps(room, 't1')).toMatchObject({ othersReady: false, othersWaitingFor: ['B'] });
    room = apply(room, { 'go/b': stepKey(room.teamState.t1) });
    expect(teamTaps(room, 't1')).toMatchObject({ othersReady: true, othersWaitingFor: [], all: false });
    expect(buildTeamAuto(room, plan, 't1', 0, AUTO)).toBeNull(); // waits for the leader's Start
    room = apply(room, { 'go/a': stepKey(room.teamState.t1) });
    expect(apply(room, buildTeamAuto(room, plan, 't1', 0, AUTO)).teamState.t1.phase).toBe('playing');
  });

  it('does not wait for offline players, but never starts a team with nobody online', () => {
    let room = apply(started(), { 'players/b/connected': false });
    room = apply(room, { 'go/a': stepKey(room.teamState.t1) });
    expect(teamTaps(room, 't1').all).toBe(true);
    room = apply(room, { 'players/a/connected': false });
    expect(teamTaps(room, 't1')).toMatchObject({ total: 0, all: false });
  });

  it('an old tap (another round or attempt) does not count', () => {
    let room = started();
    room = apply(room, { 'go/a': `${plan[0].slot.id}:1:intro`, 'go/b': `${plan[1].slot.id}:0:intro` });
    expect(teamTaps(room, 't1').ready).toBe(0);
  });

  it('waits while the host paused everything or auto-advance is off', () => {
    const room = tapAll(started(), 't1');
    expect(buildTeamAuto(apply(room, { 'state/paused': true }), plan, 't1', 0, AUTO)).toBeNull();
    expect(buildTeamAuto(apply(room, { 'state/autoAdvance': false }), plan, 't1', 0, AUTO)).toBeNull();
  });
});

describe('teams at their own pace', () => {
  it('playing -> results on time up (after the grace) or when the score is in', () => {
    let room = playingRoom();
    const ends = room.teamState.t1.endsAt!;
    expect(buildTeamAuto(room, plan, 't1', ends + 1000, AUTO)).toBeNull(); // grace
    expect(apply(room, buildTeamAuto(room, plan, 't1', ends + 2500, AUTO)).teamState.t1.phase).toBe('results');
    room = apply(room, { [`subs/${plan[0].slot.id}/t2`]: { by: 'c', at: 0, score: 60, done: true } });
    expect(buildTeamAuto(room, plan, 't2', 10, AUTO)).toBeNull(); // the engine waits a moment first
    expect(apply(room, buildTeamAuto(room, plan, 't2', 10, { ...AUTO, scoreInLongEnough: true })).teamState.t2.phase).toBe('results');
  });

  it('continue -> next round intro, and teams can be in different rounds at once', () => {
    let room = playingRoom();
    room = apply(room, buildTeamNext(room, plan, 't1', 100)); // t1 -> results
    expect(room.teamState.t1.phase).toBe('results');
    expect(buildTeamAuto(room, plan, 't1', 100, AUTO)).toBeNull(); // nobody tapped Continue yet
    room = apply(room, { 'go/b': stepKey(room.teamState.t1) });
    expect(buildTeamAuto(room, plan, 't1', 100, AUTO)).toBeNull(); // only the leader takes the team back to the map
    room = apply(room, { 'go/a': stepKey(room.teamState.t1) }); // a = the leader
    room = apply(room, buildTeamAuto(room, plan, 't1', 200, AUTO));
    expect(room.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 1, roundId: plan[1].slot.id });
    expect(room.teamState.t2).toMatchObject({ phase: 'playing', roundIndex: 0 });
    expect(room.holders.t1).toBeUndefined(); // picked again when the next stop starts
    room = leaderStarts(room, 't1');
    expect(room.teamState.t1).toMatchObject({ phase: 'intro', roundIndex: 1 });
    expect(room.holders.t1).toBeDefined();
  });

  it('after the last round a team is done; the game ends when every team is done', () => {
    let room = started();
    let guard = 0;
    while (room.teamState.t1.phase !== 'done' && guard++ < 100) room = apply(room, buildTeamNext(room, plan, 't1', 1000));
    expect(guard).toBe(plan.length * 4 - 1); // intro, playing, results, trail per stop (started in the intro)
    expect(room.teamState.t1).toMatchObject({ phase: 'done', roundIndex: plan.length, roundId: null, endsAt: null });
    expect(room.holders.t1).toBeUndefined();
    expect(buildTeamNext(room, plan, 't1', 1000)).toBeNull();
    expect(buildTeamAuto(room, plan, 't1', 1000, AUTO)).toBeNull();
    expect(teamDone(room, 't1')).toBe(true);
    expect(allTeamsDone(room)).toBe(false); // t2 is still in round 1
    while (room.teamState.t2.phase !== 'done' && guard++ < 200) room = apply(room, buildTeamNext(room, plan, 't2', 1000));
    expect(allTeamsDone(room)).toBe(true);
  });

  it('a team that gets its first player after the start begins on the trail at stop 1', () => {
    let room = apply(started(), { 'assign/c': 't3' });
    room = apply(room, buildTeamAuto(room, plan, 't3', 0, AUTO));
    expect(room.teamState.t3).toMatchObject({ phase: 'trail', roundIndex: 0 });
    room = leaderStarts(room, 't3');
    expect(room.teamState.t3.phase).toBe('intro');
    expect(room.holders.t3).toBe('c');
  });

  it('a moved player follows the new team', () => {
    let room = playingRoom();
    room = apply(room, buildTeamNext(room, plan, 't1', 0));
    room = apply(room, buildMovePlayer(room, 'c', 't1', false));
    expect(room.assign.c).toBe('t1');
    expect(teamTaps(room, 't1').total).toBe(3);
  });
});

describe('per-team host controls', () => {
  it('skip goes to results with the round marked skipped, for that team only', () => {
    let room = playingRoom();
    room = apply(room, buildSkipRound(room, 't1'));
    expect(room.teamState.t1).toMatchObject({ phase: 'results', skipped: true });
    expect(room.teamState.t2.phase).toBe('playing');
  });

  it('skip also works from the trail; replay does nothing there', () => {
    const room = onTrail();
    expect(buildReplayRound(room, plan, 't1')).toEqual({});
    expect(apply(room, buildSkipRound(room, 't1')).teamState.t1).toMatchObject({ phase: 'results', skipped: true, roundIndex: 0 });
  });

  it('replay goes back to the intro with the next attempt and clears the score', () => {
    let room = playingRoom();
    room = apply(room, { [`subs/${plan[0].slot.id}/t1`]: { by: 'a', at: 0, score: 10, done: true } });
    room = apply(room, buildReplayRound(room, plan, 't1'));
    expect(room.teamState.t1).toMatchObject({ phase: 'intro', attempt: 1, roundIndex: 0 });
    expect(room.subs[plan[0].slot.id]?.t1).toBeUndefined();
  });

  it('pauses, resumes and adds time for one team', () => {
    let room = playingRoom();
    const t = room.teamState.t1;
    expect(timeLeftMs(t, 4000)).toBe(t.endsAt! - 4000);
    room = apply(room, buildPause(room, 't1', 4000));
    const left = room.teamState.t1.pausedLeftMs!;
    expect(timeLeftMs(room.teamState.t1, 99_999)).toBe(left); // frozen
    expect(buildTeamAuto(room, plan, 't1', 9e12, AUTO)).toBeNull(); // paused teams do not move on
    room = apply(room, buildAddTime(room, 't1', 30_000));
    expect(timeLeftMs(room.teamState.t1, 0)).toBe(left + 30_000);
    room = apply(room, buildResume(room, 't1', 50_000));
    expect(timeLeftMs(room.teamState.t1, 50_000)).toBe(left + 30_000);
    expect(room.teamState.t1.durationMs).toBe(t.durationMs + 30_000);
    expect(room.teamState.t2.pausedLeftMs ?? null).toBeNull();
  });

  it('pause all / resume all', () => {
    let room = playingRoom();
    room = apply(room, buildPauseAll(room, 1000));
    expect(room.state.paused).toBe(true);
    expect(room.teamState.t1.pausedLeftMs).not.toBeNull();
    expect(room.teamState.t2.pausedLeftMs).not.toBeNull();
    room = apply(room, buildResumeAll(room, 5000));
    expect(room.state.paused).toBeUndefined();
    expect(room.teamState.t1.pausedLeftMs ?? null).toBeNull();
  });

  it('never goes below zero', () => {
    expect(timeLeftMs({ endsAt: 1, pausedLeftMs: null }, 5)).toBe(0);
  });
});

describe('config', () => {
  it('the shipped config is valid', () => {
    expect(checkConfig()).toEqual([]);
  });

  it('has 14 rounds, with 5 side stops', () => {
    expect(plan.length).toBe(14);
    expect(plan.filter((r) => r.slot.side).map((r) => r.slot.id)).toEqual(['new-faces', 'babies', 'newcomers', 'new-goer', 'secret-angel']);
  });
});

describe('everyonePlays reporter failover', () => {
  const together = plan.map((r) => ({ ...r, def: { ...r.def, everyonePlays: true } }));

  it('moves the reporter to a connected teammate when the holder goes offline', () => {
    let room = playingRoom();
    room = apply(room, { 'holders/t1': 'a', 'holders/t2': 'c', 'players/a/connected': false });
    expect(buildReporterFailover(room, together)).toEqual({ 'holders/t1': 'b' });
  });

  it('does nothing in normal rounds, outside play, or when nobody else is online', () => {
    let room = playingRoom();
    room = apply(room, { 'holders/t1': 'a', 'holders/t2': 'c', 'players/a/connected': false });
    expect(buildReporterFailover(room, plan.map((r) => ({ ...r, def: { ...r.def, everyonePlays: false } })))).toBeNull();
    expect(buildReporterFailover(apply(room, { 'teamState/t1/phase': 'results' }), together)).toBeNull();
    expect(buildReporterFailover(apply(room, { 'players/b/connected': false }), together)).toBeNull();
  });
});

describe('playMsFor (round length from team sizes)', () => {
  const base = { ...plan[0], untimed: false, playMs: 255_000 }; // a timed round in first place
  const perPlayer = { ...base, def: { ...base.def, playMsFor: (sizes: number[]) => Math.max(...sizes) * 60_000 } };

  it('uses the round\'s own length when it has playMsFor, else the configured playMs', () => {
    expect(roundPlayMs(perPlayer, [2, 4, 3])).toBe(240_000);
    expect(roundPlayMs(perPlayer, [2, 4, 3], 0.15)).toBe(36_000);
    expect(roundPlayMs(base, [2, 4, 3])).toBe(base.playMs);
    const broken = { ...base, def: { ...base.def, playMsFor: () => NaN } };
    expect(roundPlayMs(broken, [3])).toBe(base.playMs);
  });

  it('starts the playing phase with that length, counting only active teams', () => {
    const custom = [perPlayer, ...plan.slice(1)];
    const room = started(custom);
    expect(activeTeamSizes(room)).toEqual([2, 1]); // t3 is empty
    const next = apply(room, buildTeamNext(room, custom, 't1', 1000));
    expect(next.teamState.t1.phase).toBe('playing');
    expect(next.teamState.t1.durationMs).toBe(120_000);
    expect(next.teamState.t1.endsAt).toBe(121_000);
  });

  it('a round with no timer gets the hidden safety cap, never playMsFor', () => {
    const toronto = getPlan().find((r) => r.slot.id === 'toronto')!;
    expect(toronto.untimed).toBe(true);
    expect(roundPlayMs(toronto, [4, 4, 3])).toBe(gameConfig.defaults.untimedCapMs);
    expect(roundPlayMs(toronto, [6, 5])).toBe(gameConfig.defaults.untimedCapMs);
    expect(getPlan().find((r) => r.slot.id === 'volunteer-day')!.untimed).toBe(true); // practice with no time limit
    expect(getPlan().find((r) => r.slot.id === 'tang-yuan')!.untimed).toBe(true); // practice with no time limit
  });
});

describe('host tools', () => {
  const total = (room: Room, t: string) => teamTotals([t], room.subs, room.adjust, plan.map((r) => r.slot.id))[t];

  it('send a team to any stop: earlier stops show as done, the engine waits for the leader', () => {
    let room = playingRoom();
    room = apply(room, buildSendToStop(room, plan, 't1', 4));
    expect(room.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 4, roundId: plan[4].slot.id });
    expect(room.holders.t1).toBeUndefined();
    expect(stopStatus(room.teamState.t1, 2)).toBe('done');
    expect(stopStatus(room.teamState.t1, 4)).toBe('current');
    expect(room.teamState.t2.phase).toBe('playing'); // other team untouched
    // old taps do not start it
    expect(buildTeamAuto(room, plan, 't1', 0, AUTO)).toBeNull();
    // past the last stop = done
    expect(apply(room, buildSendToStop(room, plan, 't1', 999)).teamState.t1.phase).toBe('done');
  });

  it('going back to a stop already played gives it a fresh attempt (clean multiplayer data)', () => {
    let room = playingRoom();
    expect(room.attempts.t1[plan[0].slot.id]).toBe(0);
    room = apply(room, buildSendToStop(room, plan, 't1', 0));
    expect(room.teamState.t1.attempt).toBe(1);
    expect(nextAttempt(room, 't1', plan[3].slot.id)).toBe(0);
    room = apply(room, buildTeamNext(room, plan, 't1', 0)); // Start now
    expect(room.teamState.t1).toMatchObject({ phase: 'intro', roundIndex: 0, attempt: 1 });
    // replay after that goes one higher again
    room = apply(room, buildReplayRound(room, plan, 't1'));
    expect(room.teamState.t1.attempt).toBe(2);
  });

  it('start a stop now from the picker goes straight to its intro', () => {
    let room = onTrail();
    room = apply(room, buildStartStopNow(room, plan, 't2', 3));
    expect(room.teamState.t2).toMatchObject({ phase: 'intro', roundIndex: 3, roundId: plan[3].slot.id, attempt: 0 });
    expect(room.holders.t2).toBe('c');
  });

  it('mark done with a score: counts in the total and the team moves to the next stop', () => {
    let room = playingRoom();
    room = apply(room, buildMarkDone(room, plan, 't1', 73, 1000));
    expect(room.subs[plan[0].slot.id].t1).toMatchObject({ score: 73, done: true, by: 'h' });
    expect(room.stats[plan[0].slot.id].t1.latest?.score).toBe(73);
    expect(room.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 1 });
    expect(total(room, 't1')).toBe(73);
    // scores are clamped
    room = apply(room, buildMarkDone(room, plan, 't1', 250, 1000));
    expect(room.subs[plan[1].slot.id].t1.score).toBe(100);
    // on the last stop -> done; nothing to mark once done
    room = apply(room, buildSendToStop(room, plan, 't1', plan.length - 1));
    room = apply(room, buildMarkDone(room, plan, 't1', 10, 1000));
    expect(room.teamState.t1.phase).toBe('done');
    expect(buildMarkDone(room, plan, 't1', 10, 1000)).toEqual({});
  });

  it('back to the trail from any phase keeps earlier scores; a done team goes back to its last stop', () => {
    let room = playingRoom();
    room = apply(room, buildMarkDone(room, plan, 't1', 50, 0));
    room = apply(room, buildStartStopNow(room, plan, 't1', 1));
    room = apply(room, buildBackToTrail(room, plan, 't1'));
    expect(room.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 1 });
    expect(total(room, 't1')).toBe(50);
    room = apply(room, buildSendToStop(room, plan, 't1', plan.length));
    room = apply(room, buildBackToTrail(room, plan, 't1')); // un-finish
    expect(room.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: plan.length - 1 });
  });

  it('edit a round score or clear it; best is only raised; adjust is set directly', () => {
    let room = onTrail();
    const id = plan[2].slot.id;
    room = apply(room, buildSetRoundScore(room, 't1', id, 80, 5));
    room = apply(room, buildSetRoundScore(room, 't1', id, 40, 6));
    expect(room.subs[id].t1.score).toBe(40);
    expect(room.stats[id].t1).toMatchObject({ latest: { score: 40 }, best: { score: 80 } });
    room = apply(room, buildSetAdjust('t1', -7));
    expect(total(room, 't1')).toBe(33);
    room = apply(room, buildSetRoundScore(room, 't1', id, null, 7));
    expect(room.subs[id]?.t1).toBeUndefined();
    expect(total(room, 't1')).toBe(-7);
  });

  it('end game, reopen keeps everything; reset to lobby keeps players and teams only', () => {
    let room = playingRoom();
    room = apply(room, buildMarkDone(room, plan, 't1', 60, 0));
    room = apply(room, buildEndGame());
    room = apply(room, buildReopenGame());
    expect(room.state.phase).toBe('game');
    expect(room.teamState.t1.roundIndex).toBe(1);
    expect(total(room, 't1')).toBe(60);
    room = apply(room, buildResetToLobby());
    expect(room.state.phase).toBe('lobby');
    expect(room.teamState).toEqual({});
    expect(room.subs).toEqual({});
    expect(room.attempts).toEqual({});
    expect(Object.keys(room.players).sort()).toEqual(['a', 'b', 'c']);
    expect(room.assign).toEqual({ a: 't1', b: 't1', c: 't2' });
    expect(apply(room, buildSetTimerFactor(0.5)).meta.timerFactor).toBe(0.5);
    expect(buildSetTimerFactor(0)).toEqual({});
  });

  it('kick a player: gone from the room; a holder passes the phone; a picked leader is cleared', () => {
    let room = playingRoom();
    room = apply(room, buildSetLeader('t1', 'a'));
    const holder = room.holders.t1;
    const other = holder === 'a' ? 'b' : 'a';
    room = apply(room, { [`go/${holder}`]: 'x' });
    room = apply(room, buildKickPlayer(room, holder, false));
    expect(room.players[holder]).toBeUndefined();
    expect(room.assign[holder]).toBeUndefined();
    expect(room.go[holder]).toBeUndefined();
    expect(room.holders.t1).toBe(other);
    if (holder === 'a') expect(room.leaders.t1).toBeUndefined();
    // last one on a team: no holder left
    room = apply(room, buildKickPlayer(room, 'c', false));
    expect(room.holders.t2).toBeUndefined();
  });

  it('a half-written player entry (removed phone marking itself offline) is ignored', () => {
    const room = apply(makeRoom(), { 'players/zz/connected': false });
    expect(room.players.zz).toBeUndefined();
  });

  it('rename player and team, mark offline', () => {
    let room = makeRoom();
    room = apply(room, buildRenamePlayer('a', '  Annie  '));
    expect(room.players.a.name).toBe('Annie');
    expect(buildRenamePlayer('a', '   ')).toEqual({});
    room = apply(room, buildRenameTeam('t1', 'Fixers'));
    expect(room.teams.t1.name).toBe('Fixers');
    room = apply(room, buildMarkOffline(room, 'b'));
    expect(room.players.b.connected).toBe(false);
    expect(buildMarkOffline(room, 'nobody')).toEqual({});
  });

  it('add a team with the next free style; delete only an empty team', () => {
    let room = makeRoom();
    const styles = [{ name: 'One', color: '#f00', symbol: '1' }, { name: 'New', color: '#abc', symbol: 'N' }];
    room = apply(room, buildAddTeam(room, styles));
    expect(room.teams.t4).toEqual({ id: 't4', name: 'New', color: '#abc', symbol: 'N' });
    expect(buildDeleteTeam(room, 't1')).toEqual({}); // has players
    room = apply(room, buildDeleteTeam(room, 't3'));
    expect(room.teams.t3).toBeUndefined();
  });

  it('player status: online, last tap and whether it counts, downloaded stop', () => {
    let room = started();
    const key = stepKey(room.teamState.t1)!;
    room = apply(room, { 'go/a': key, [`ready/a`]: plan[0].slot.id, 'players/b/connected': false });
    const a = playerStatus(room, plan, 'a');
    expect(a).toMatchObject({ online: true, tapCounts: true, downloaded: plan[0].slot.stop });
    expect(a.lastTap).toContain("I'm ready");
    expect(playerStatus(room, plan, 'b')).toMatchObject({ online: false, lastTap: null, tapCounts: false });
  });
});

describe('play a done stop again', () => {
  const id0 = plan[0].slot.id;
  /** t1 finished stop 1 with `score` and is on the trail at stop 2. */
  function afterStop1(score: number): Room {
    let room = playingRoom();
    room = apply(room, { [`subs/${id0}/t1`]: { by: 'a', at: 0, score, done: true } });
    room = apply(room, buildTeamNext(room, plan, 't1', 100)); // results
    room = apply(room, buildTeamNext(room, plan, 't1', 100)); // trail at stop 2
    expect(room.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 1 });
    return room;
  }
  function replay(room: Room, score: number | null): Room {
    room = apply(room, { 'go/b': replayKey(room, 't1', id0) });
    expect(buildTeamAuto(room, plan, 't1', 0, AUTO)).toBeNull(); // only the leader can start it
    room = apply(room, { 'go/a': replayKey(room, 't1', id0) });
    room = apply(room, buildTeamAuto(room, plan, 't1', 0, AUTO));
    expect(room.teamState.t1).toMatchObject({ phase: 'intro', roundIndex: 0, roundId: id0, attempt: 1, returnTo: 1 });
    expect(stopStatus(room.teamState.t1, 0)).toBe('done');
    expect(stopStatus(room.teamState.t1, 1)).toBe('current');
    room = apply(room, buildTeamNext(room, plan, 't1', 0)); // playing
    if (score != null) room = apply(room, { [`subs/${id0}/t1`]: { by: 'a', at: 1, score, done: true } });
    return apply(room, buildTeamNext(room, plan, 't1', 0)); // results
  }
  const total = (room: Room) => teamTotals(['t1'], countedSubs(room), room.adjust).t1;

  it('the leader replays it, the old score counts meanwhile, then the team is back at its next stop', () => {
    let room = afterStop1(70);
    room = apply(room, { 'go/a': replayKey(room, 't1', id0) });
    room = apply(room, buildTeamAuto(room, plan, 't1', 0, AUTO));
    expect(total(room)).toBe(70); // kept while the replay runs
    room = afterStop1(70);
    room = replay(room, 40);
    expect(total(room)).toBe(70);
    room = apply(room, buildTeamNext(room, plan, 't1', 0)); // back to the map
    expect(room.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 1 });
    expect(room.teamState.t1.returnTo ?? null).toBeNull();
    expect(room.subs[id0].t1.score).toBe(70); // the better one stays
    expect(room.kept.t1?.[id0]).toBeUndefined();
  });

  it('a better replay score replaces the old one', () => {
    let room = replay(afterStop1(30), 90);
    room = apply(room, buildTeamNext(room, plan, 't1', 0));
    expect(room.subs[id0].t1.score).toBe(90);
    expect(total(room)).toBe(90);
  });

  it('cannot replay a stop not done yet, and an old tap does not start it twice', () => {
    let room = afterStop1(50);
    room = apply(room, { 'go/a': replayKey(room, 't1', plan[1].slot.id) }); // current stop, not done
    expect(buildTeamAuto(room, plan, 't1', 0, AUTO)).toBeNull();
    room = replay(room, 20);
    const oldTap = room.go.a;
    room = apply(room, buildTeamNext(room, plan, 't1', 0));
    expect(room.go.a).toBe(oldTap);
    expect(buildTeamAuto(room, plan, 't1', 0, AUTO)).toBeNull(); // the attempt moved on
  });

  it('a team that finished everything can replay and goes back to done', () => {
    let room = started();
    while (room.teamState.t1.phase !== 'done') room = apply(room, buildTeamNext(room, plan, 't1', 1000));
    room = apply(room, { 'go/a': replayKey(room, 't1', id0) });
    room = apply(room, buildTeamAuto(room, plan, 't1', 0, AUTO));
    expect(room.teamState.t1).toMatchObject({ phase: 'intro', roundIndex: 0, returnTo: plan.length });
    expect(teamDone(room, 't1')).toBe(false);
    room = apply(room, buildTeamNext(room, plan, 't1', 0));
    room = apply(room, buildTeamNext(room, plan, 't1', 0));
    room = apply(room, buildTeamNext(room, plan, 't1', 0));
    expect(room.teamState.t1.phase).toBe('done');
  });

  it('host back-to-trail during a replay keeps the old score and returns to the next stop; host score wins', () => {
    let room = afterStop1(60);
    room = apply(room, { 'go/a': replayKey(room, 't1', id0) });
    room = apply(room, buildTeamAuto(room, plan, 't1', 0, AUTO));
    const back = apply(room, buildBackToTrail(room, plan, 't1'));
    expect(back.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 1 });
    expect(back.subs[id0].t1.score).toBe(60);
    const marked = apply(room, buildMarkDone(room, plan, 't1', 10, 5));
    expect(marked.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 1 });
    expect(marked.subs[id0].t1.score).toBe(10);
    expect(marked.kept.t1?.[id0]).toBeUndefined();
  });

  it('after the end, a leader replaying a stop reopens the game; it ends again when everyone is done', () => {
    let room = started();
    for (const t of ['t1', 't2']) while (room.teamState[t].phase !== 'done') room = apply(room, buildTeamNext(room, plan, t, 1000));
    room = apply(room, buildEndGame());
    expect(buildReplayAfterEnd(room, plan)).toBeNull(); // nobody asked
    room = apply(room, { 'go/b': replayKey(room, 't1', id0) });
    expect(buildReplayAfterEnd(room, plan)).toBeNull(); // b is not the leader
    room = apply(room, { 'go/a': replayKey(room, 't1', id0) });
    room = apply(room, buildReplayAfterEnd(room, plan));
    expect(room.state.phase).toBe('game');
    expect(room.teamState.t1).toMatchObject({ phase: 'intro', roundIndex: 0, returnTo: plan.length });
    expect(room.teamState.t2.phase).toBe('done');
    expect(allTeamsDone(room)).toBe(false);
    for (let k = 0; k < 3; k++) room = apply(room, buildTeamNext(room, plan, 't1', 0));
    expect(allTeamsDone(room)).toBe(true);
  });
});

describe('players pick their own team in the lobby', () => {
  const styles = [
    { name: 'One', color: '#f00', symbol: '1' }, { name: 'Two', color: '#0f0', symbol: '2' },
    { name: 'Empty', color: '#00f', symbol: '3' }, { name: 'Four', color: '#ff0', symbol: '4' },
  ];
  const ask = (room: Room, uid: string, want: string, at = 1) => apply(room, { [`teamReq/${uid}`]: { want, at } });

  it('join moves the player and clears the request', () => {
    let room = ask(makeRoom(), 'a', 't3');
    room = apply(room, buildTeamRequests(room, styles));
    expect(room.assign.a).toBe('t3');
    expect(room.teamReq).toEqual({});
  });

  it('make a new team: next config team, the maker leads it', () => {
    let room = ask(makeRoom(), 'a', 'new');
    room = apply(room, buildTeamRequests(room, styles));
    expect(room.assign.a).toBe('t4');
    expect(room.teams.t4.name).toBe('Four');
    expect(teamLeader(room, 't4')).toBe('a');
    expect(room.teams.t1).toBeDefined(); // b is still on t1
  });

  it('the team you leave is removed if nobody is left on it', () => {
    let room = ask(makeRoom(), 'c', 't1');
    room = apply(room, buildTeamRequests(room, styles));
    expect(room.assign.c).toBe('t1');
    expect(room.teams.t2).toBeUndefined();
  });

  it('nothing happens if you are already alone on a team, or every config team is used', () => {
    let room = ask(makeRoom(), 'c', 'new'); // c is alone on t2 already
    room = apply(room, buildTeamRequests(room, styles));
    expect(room.assign.c).toBe('t2');
    expect(Object.keys(room.teams).length).toBe(3);
    room = ask(room, 'a', 'new');
    room = apply(room, buildTeamRequests(room, styles.slice(0, 3))); // only 3 styles: full
    expect(room.assign.a).toBe('t1');
  });

  it('two players make teams at the same moment: two different teams', () => {
    let room = ask(ask(makeRoom(), 'a', 'new', 1), 'c', 't1', 0); // c joins t1 first, so b is not left alone
    room = ask(room, 'b', 'new', 2);
    room = apply(room, buildTeamRequests(room, [...styles, { name: 'Five', color: '#0ff', symbol: '5' }]));
    expect(room.assign.a).toBe('t4');
    expect(room.assign.b).toBe('t5');
    expect(room.assign.c).toBe('t1');
  });

  it('ignored after the game started (and cleared)', () => {
    let room = ask(onTrail(), 'a', 't2');
    room = apply(room, buildTeamRequests(room, styles));
    expect(room.assign.a).toBe('t1');
    expect(room.teamReq).toEqual({});
  });

  it('nobody is auto-assigned in the lobby; in the game, late joiners still go to a team', () => {
    let room = apply(makeRoom(), { 'players/d': { name: 'D', joinedAt: 9, connected: true } });
    expect(buildAssignLateJoiners(room)).toBeNull();
    room = apply(room, buildStartGame(room, plan));
    expect(buildAssignLateJoiners(room)).toEqual({ 'assign/d': 't3' });
  });
});

describe('personal rooms (a player hosts on /play)', () => {
  const style = { name: 'Road Runners', color: '#f00', symbol: '🚗' };
  function personal(): Room {
    const base = normalizeRoom({
      meta: { hostUid: 'a', createdAt: 0, seed: 's', timerFactor: 1, personal: true },
      state: { phase: 'lobby', autoAdvance: true },
      players: { a: { name: 'A', joinedAt: 1, connected: true } },
    })!;
    return apply(base, buildStartPersonalRoom(base, plan, 'a', style));
  }
  const finish = (room: Room, roundId: string) => apply(room, { [`subs/${roundId}/t1`]: { by: 'a', at: 1, score: 50, done: true } });
  /** Run the team's current stop to its end and back to the trail. */
  function playThrough(room: Room): Room {
    room = apply(room, buildTeamNext(room, plan, 't1', 0)); // intro -> playing
    room = finish(room, room.teamState.t1.roundId!);
    room = apply(room, buildTeamNext(room, plan, 't1', 0)); // -> results
    return apply(room, buildTeamNext(room, plan, 't1', 0)); // -> trail
  }

  it('the maker gets a team, leads it, and is on the trail at stop 1 at once', () => {
    const room = personal();
    expect(room.state.phase).toBe('game');
    expect(room.assign.a).toBe('t1');
    expect(teamLeader(room, 't1')).toBe('a');
    expect(room.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 0 });
  });

  it('every stop is open: the leader can start stop 4 first, then comes back to stop 1', () => {
    let room = personal();
    const id = plan[3].slot.id;
    room = apply(room, { 'go/a': replayKey(room, 't1', id) });
    expect(replayRequest(room, plan, 't1')).toBe(3);
    room = apply(room, buildTeamAuto(room, plan, 't1', 0, AUTO));
    expect(room.teamState.t1).toMatchObject({ phase: 'intro', roundIndex: 3, returnTo: 0 });
    room = playThrough(room);
    expect(room.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 0 });
    const scored = scoredStops(room, plan, 't1');
    expect(scored.has(3)).toBe(true);
    expect(stopStatus(room.teamState.t1, 3, scored)).toBe('done');
    expect(stopStatus(room.teamState.t1, 5, scored)).toBe('current'); // open, not locked
  });

  it('stops already played are skipped when moving on; all scored = done', () => {
    let room = personal();
    room = finish(room, plan[1].slot.id); // stop 2 already has a score
    room = apply(room, buildTeamNext(room, plan, 't1', 0)); // start stop 1
    room = playThrough(room);
    expect(room.teamState.t1.roundIndex).toBe(2);
    for (const r of plan) room = finish(room, r.slot.id);
    room = apply(room, { 'teamState/t1/phase': 'results', 'teamState/t1/roundIndex': 2, 'teamState/t1/roundId': plan[2].slot.id });
    room = apply(room, buildTeamNext(room, plan, 't1', 0));
    expect(room.teamState.t1.phase).toBe('done');
  });

  it('normal rooms still lock stops and do not allow starting a later stop', () => {
    let room = onTrail();
    room = apply(room, { [`go/${actingLeader(room, 't1')}`]: replayKey(room, 't1', plan[3].slot.id) });
    expect(replayRequest(room, plan, 't1')).toBeNull();
    expect(stopStatus(room.teamState.t1, 3)).toBe('locked');
  });

  it('a friend who joins later goes onto the team', () => {
    let room = personal();
    room = apply(room, { 'players/b': { name: 'B', joinedAt: 2, connected: true } });
    expect(buildAssignLateJoiners(room)).toEqual({ 'assign/b': 't1' });
  });
});

describe('the leader takes the team back to the roadmap mid-stop', () => {
  it('works from the intro and while playing; only the acting leader counts', () => {
    let room = started(); // t1 in round 1's intro
    const leader = actingLeader(room, 't1')!;
    const other = membersOfTeamIds(room, 't1').find((id) => id !== leader)!;
    room = apply(room, { [`go/${other}`]: backKey(room.teamState.t1) });
    expect(buildTeamAuto(room, plan, 't1', 0, AUTO)).toBeNull(); // not the leader: ignored (and not everyone is ready)
    room = apply(room, buildTeamNext(room, plan, 't1', 0)); // -> playing
    room = apply(room, { [`go/${leader}`]: backKey(room.teamState.t1) });
    room = apply(room, buildTeamAuto(room, plan, 't1', 0, AUTO));
    expect(room.teamState.t1).toMatchObject({ phase: 'trail', roundIndex: 0 });
  });
});
describe('the leader skips to the results mid-stop', () => {
  it('ends the minigame now, once; only the acting leader counts', () => {
    let room = started();
    const leader = actingLeader(room, 't1')!;
    const other = membersOfTeamIds(room, 't1').find((id) => id !== leader)!;
    expect(skipKey(room.teamState.t1)).toBeNull(); // not in the intro
    room = apply(room, buildTeamNext(room, plan, 't1', 0));
    room = apply(room, { [`go/${other}`]: skipKey(room.teamState.t1) });
    expect(buildTeamAuto(room, plan, 't1', 100, AUTO)).toBeNull();
    room = apply(room, { [`go/${leader}`]: skipKey(room.teamState.t1) });
    room = apply(room, buildTeamAuto(room, plan, 't1', 100, AUTO));
    expect(room.teamState.t1).toMatchObject({ phase: 'playing', endsAt: 100 });
    expect(buildTeamAuto(room, plan, 't1', 101, AUTO)).toBeNull(); // the end is not pushed back again
    room = apply(room, buildTeamAuto(room, plan, 't1', 100 + AUTO.graceMs, AUTO));
    expect(room.teamState.t1.phase).toBe('results');
  });
});
function membersOfTeamIds(room: Room, t: string) { return Object.entries(room.assign).filter(([, x]) => x === t).map(([id]) => id); }
