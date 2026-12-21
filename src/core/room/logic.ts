// Pure room logic: reading a Room and building database updates.
// Every "build" function returns a multi-path update relative to rooms/{code}.
// No Firebase calls here, so it is easy to test.
import type { PlannedRound } from '../plan';
import {
  addToSmallestTeam, makeTeams, membersOf, passHolder, recordTurn, shuffleIntoTeams,
  startRoundHolders, teamCountFor, type TeamPlayer,
} from '../teams';
import type { Room, RoomState } from './types';

export type Updates = Record<string, unknown>;

export function playersList(room: Room): TeamPlayer[] {
  return Object.entries(room.players).map(([id, p]) => ({
    id, name: p.name, joinedAt: p.joinedAt ?? 0, connected: p.connected !== false,
  }));
}

export function teamIds(room: Room): string[] {
  return Object.keys(room.teams).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

export function membersOfTeam(room: Room, teamId: string): TeamPlayer[] {
  return membersOf(room.assign, teamId, playersList(room));
}

/** Teams with at least one player. Empty teams sit rounds out. */
export function activeTeamIds(room: Room): string[] {
  return teamIds(room).filter((t) => membersOfTeam(room, t).length > 0);
}

export function teamOf(room: Room, uid: string): string | null {
  const t = room.assign[uid];
  return t && room.teams[t] ? t : null;
}

export function timeLeftMs(state: RoomState, serverNow: number): number {
  if (state.pausedLeftMs != null) return Math.max(0, state.pausedLeftMs);
  if (state.endsAt == null) return 0;
  return Math.max(0, state.endsAt - serverNow);
}

/** Has every active team's holder reported a final score this round? */
export function allTeamsDone(room: Room): boolean {
  const id = room.state.roundId;
  if (!id) return false;
  const active = activeTeamIds(room);
  return active.length > 0 && active.every((t) => room.subs[id]?.[t]?.done);
}

/** Seed for a round: same for all teams, changes when the round is replayed. */
export function roundSeed(room: Room): string {
  return `${room.meta.seed}:${room.state.roundId}:${room.state.attempt}`;
}

// ---------- teams ----------

export function buildShuffleTeams(
  room: Room,
  opts: { targetSize: number; minSize: number; styles: { name: string; color: string; symbol: string }[] },
  random: () => number = Math.random,
): Updates {
  const players = playersList(room);
  const teams = makeTeams(teamCountFor(players.length, opts.targetSize, opts.minSize), opts.styles);
  return {
    teams: Object.fromEntries(teams.map((t) => [t.id, t])),
    assign: shuffleIntoTeams(players.map((p) => p.id), teams, random),
  };
}

/** Late joiners (no team yet) go to the smallest team. */
export function buildAssignLateJoiners(room: Room): Updates | null {
  const teams = teamIds(room).map((id) => room.teams[id]);
  if (!teams.length) return null;
  let assign = room.assign;
  const updates: Updates = {};
  for (const p of playersList(room)) {
    if (teamOf(room, p.id)) continue;
    assign = addToSmallestTeam(assign, p.id, teams);
    updates[`assign/${p.id}`] = assign[p.id];
  }
  return Object.keys(updates).length ? updates : null;
}

// ---------- phases ----------

function turnSeq(roundIndex: number, attempt: number) {
  return roundIndex * 100 + attempt;
}

/** Start a round's intro: pick a phone holder for every team. */
export function buildStartRound(room: Room, plan: PlannedRound[], roundIndex: number, now: number, attempt = 0): Updates {
  const r = plan[roundIndex];
  const teams = Object.fromEntries(activeTeamIds(room).map((t) => [t, membersOfTeam(room, t)]));
  const { holders, turns } = startRoundHolders(teams, room.turns, turnSeq(roundIndex, attempt));
  return {
    holders,
    turns,
    passed: null,
    passReq: null,
    [`subs/${r.slot.id}`]: null,
    state: {
      ...room.state,
      phase: 'intro',
      roundIndex,
      roundId: r.slot.id,
      attempt,
      endsAt: now + r.introMs,
      pausedLeftMs: null,
      durationMs: r.introMs,
      skipped: false,
    } satisfies RoomState,
  };
}

function phaseState(room: Room, phase: RoomState['phase'], durationMs: number | null, now: number): Updates {
  return {
    state: {
      ...room.state,
      phase,
      endsAt: durationMs == null ? null : now + durationMs,
      pausedLeftMs: null,
      durationMs: durationMs ?? 0,
    } satisfies RoomState,
  };
}

/** What comes after the current phase. */
export function buildNextPhase(room: Room, plan: PlannedRound[], now: number, finalMs: number): Updates | null {
  const { phase, roundIndex } = room.state;
  const r = plan[roundIndex];
  switch (phase) {
    case 'lobby':
      return plan.length ? buildStartRound(room, plan, 0, now) : phaseState(room, 'final', finalMs, now);
    case 'intro':
      return phaseState(room, 'playing', r.playMs, now);
    case 'playing':
      return phaseState(room, 'results', r.resultsMs, now);
    case 'results':
      return roundIndex + 1 < plan.length
        ? buildStartRound(room, plan, roundIndex + 1, now)
        : { ...phaseState(room, 'final', finalMs, now), holders: null };
    case 'final':
      return phaseState(room, 'end', null, now);
    case 'end':
      return null;
  }
}

/** Skip the current round: no points, but the letter is still given. */
export function buildSkipRound(room: Room, plan: PlannedRound[], now: number): Updates {
  const r = plan[room.state.roundIndex];
  const u = phaseState(room, 'results', r.resultsMs, now);
  (u.state as RoomState).skipped = true;
  u[`subs/${r.slot.id}`] = null;
  return u;
}

export function buildReplayRound(room: Room, plan: PlannedRound[], now: number): Updates {
  return buildStartRound(room, plan, room.state.roundIndex, now, room.state.attempt + 1);
}

/** End the minigame now. Phones report partial scores, then the host moves on. */
export function buildEndNow(now: number): Updates {
  return { 'state/endsAt': now, 'state/pausedLeftMs': null };
}

export function buildPause(room: Room, now: number): Updates {
  return { 'state/pausedLeftMs': timeLeftMs(room.state, now) };
}

export function buildResume(room: Room, now: number): Updates {
  const left = room.state.pausedLeftMs ?? 0;
  return { 'state/endsAt': now + left, 'state/pausedLeftMs': null };
}

export function buildAddTime(room: Room, ms: number): Updates {
  const s = room.state;
  return s.pausedLeftMs != null
    ? { 'state/pausedLeftMs': s.pausedLeftMs + ms, 'state/durationMs': s.durationMs + ms }
    : { 'state/endsAt': (s.endsAt ?? 0) + ms, 'state/durationMs': s.durationMs + ms };
}

// ---------- phone holder ----------

/** Host picks a specific holder for a team. Their old progress is cleared. */
export function buildSetHolder(room: Room, teamId: string, uid: string): Updates {
  const seq = turnSeq(room.state.roundIndex, room.state.attempt);
  const u: Updates = {
    [`holders/${teamId}`]: uid,
    [`turns/${uid}`]: recordTurn(room.turns, uid, seq)[uid],
  };
  if (room.state.roundId) u[`subs/${room.state.roundId}/${teamId}`] = null;
  return u;
}

/** Handle a player's "Pass to next person" request. */
export function buildPass(room: Room, teamId: string, passCountsAsTurn: boolean): Updates {
  const current = room.holders[teamId];
  const u: Updates = { [`passReq/${teamId}`]: null };
  if (!current) return u;
  const r = passHolder({
    members: membersOfTeam(room, teamId),
    turns: room.turns,
    current,
    passedThisRound: Object.keys(room.passed[teamId] ?? {}),
    seq: turnSeq(room.state.roundIndex, room.state.attempt),
    passCountsAsTurn,
  });
  u[`holders/${teamId}`] = r.holder;
  u[`passed/${teamId}`] = Object.fromEntries(r.passedThisRound.map((id) => [id, true]));
  for (const id of new Set([current, r.holder])) u[`turns/${id}`] = r.turns[id] ?? null;
  if (room.state.roundId) u[`subs/${room.state.roundId}/${teamId}`] = null;
  return u;
}

/** Move a player; if they were holding a phone, that team gets a new holder. */
export function buildMovePlayer(room: Room, uid: string, teamId: string, passCountsAsTurn: boolean): Updates {
  const u: Updates = { [`assign/${uid}`]: teamId };
  const oldTeam = teamOf(room, uid);
  if (oldTeam && room.holders[oldTeam] === uid && oldTeam !== teamId) {
    Object.assign(u, buildPass(room, oldTeam, passCountsAsTurn));
    delete u[`passReq/${oldTeam}`];
  }
  return u;
}
