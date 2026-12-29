// Pure room logic: reading a Room and building database updates.
// Every "build" function returns a multi-path update relative to rooms/{code}.
// No Firebase calls here, so it is easy to test.
//
// Self-paced teams (docs/self-paced-plan.md): after the host presses Start,
// every team moves through the rounds on its own (teamState/{teamId}):
//   trail (the leader taps the stop) -> intro (everyone taps "I'm ready") -> playing (timer)
//   -> results (everyone taps "Continue") -> trail at the next stop ... -> done
import { roundPlayMs, type PlannedRound } from '../plan';
import {
  addToSmallestTeam, makeTeams, membersOf, passHolder, recordTurn, shuffleIntoTeams,
  startRoundHolders, teamCountFor, type TeamPlayer,
} from '../teams';
import type { Room, Submission, TeamState, Timed } from './types';
import type { TeamRoundResult } from '../../rounds/types';
import { clampScore } from '../scoring';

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

/** Teams with at least one player. Empty teams sit out. */
export function activeTeamIds(room: Room): string[] {
  return teamIds(room).filter((t) => membersOfTeam(room, t).length > 0);
}

export function teamOf(room: Room, uid: string): string | null {
  const t = room.assign[uid];
  return t && room.teams[t] ? t : null;
}

/** Time left on a team's timer (frozen while paused, never below 0). */
export function timeLeftMs(t: Timed | undefined, serverNow: number): number {
  if (!t) return 0;
  if (t.pausedLeftMs != null) return Math.max(0, t.pausedLeftMs);
  if (t.endsAt == null) return 0;
  return Math.max(0, t.endsAt - serverNow);
}

/** Where a team is in the game (undefined before the host pressed Start). */
export function teamStateOf(room: Room, teamId: string | null | undefined): TeamState | undefined {
  return teamId ? room.teamState[teamId] : undefined;
}

/** Has this team's phone reported a final score for the round it is playing? */
export function teamRoundDone(room: Room, teamId: string): boolean {
  const ts = room.teamState[teamId];
  return !!ts?.roundId && !!room.subs[ts.roundId]?.[teamId]?.done;
}

/** Seed for a team's round: the same for every team, changes when the round is replayed. */
export function roundSeed(room: Room, teamId: string): string {
  const ts = room.teamState[teamId];
  return `${room.meta.seed}:${ts?.roundId}:${ts?.attempt ?? 0}`;
}

// ---------- team leader ----------

/** The team's leader: the one the host picked (if still on the team), else the first to join. */
export function teamLeader(room: Room, teamId: string): string | null {
  const members = membersOfTeam(room, teamId);
  const picked = room.leaders[teamId];
  return members.find((m) => m.id === picked)?.id ?? members[0]?.id ?? null;
}

/**
 * Who leads right now: the leader if online, else the next connected
 * teammate after them (in join order, going round). null = nobody online.
 */
export function actingLeader(room: Room, teamId: string): string | null {
  const members = membersOfTeam(room, teamId);
  const start = Math.max(0, members.findIndex((m) => m.id === teamLeader(room, teamId)));
  for (let k = 0; k < members.length; k++) {
    const m = members[(start + k) % members.length];
    if (m.connected) return m.id;
  }
  return null;
}

/** Host: make this player their team's leader. */
export function buildSetLeader(teamId: string, uid: string): Updates {
  return { [`leaders/${teamId}`]: uid };
}

// ---------- the trail: which stops are open ----------

export type StopStatus = 'done' | 'current' | 'locked';

/**
 * A stop on a team's trail (index into the plan): done (✓, can be opened
 * again), current (the next one to play) or locked (finish the current one first).
 */
export function stopStatus(ts: TeamState | undefined, index: number, scored?: Set<number>): StopStatus {
  // Personal room (scored given): every stop is open; done once the team has a score for it.
  if (scored) return scored.has(index) ? 'done' : 'current';
  if (!ts) return index === 0 ? 'current' : 'locked';
  if (ts.returnTo != null) return index < ts.returnTo ? 'done' : index === ts.returnTo ? 'current' : 'locked'; // replaying an old stop
  if (ts.phase === 'done' || index < ts.roundIndex) return 'done';
  if (index === ts.roundIndex) return ts.phase === 'results' ? 'done' : 'current';
  return 'locked';
}

// ---------- taps: open the stop / "I'm ready" + leader's Start / "Back to the map" ----------

/**
 * The step a team is on, e.g. "hike:0:intro". A player's tap (go/{uid})
 * counts only while it matches, so old taps never carry over.
 * Trail: only the acting leader's tap counts (it opens the stop).
 * Intro: everyone taps "I'm ready"; the leader's tap is the "Start" (their
 * phone allows it once everyone else is ready), so all tapped = go.
 * Results: only the acting leader's tap counts ("Back to the map").
 */
export function stepKey(ts: TeamState | undefined): string | null {
  if (!ts || (ts.phase !== 'trail' && ts.phase !== 'intro' && ts.phase !== 'results')) return null;
  return `${ts.roundId}:${ts.attempt}:${ts.phase}`;
}

/** What the leader's phone writes to go/{uid} to take the team back to the roadmap mid-stop (intro or playing). */
export function backKey(ts: TeamState | undefined): string | null {
  if (!ts || (ts.phase !== 'intro' && ts.phase !== 'playing')) return null;
  return `back:${ts.roundId}:${ts.attempt}`;
}

/** The acting leader asked to leave the current stop and go back to the roadmap. */
export function leaderWantsBack(room: Room, teamId: string): boolean {
  const key = backKey(room.teamState[teamId]);
  const leader = actingLeader(room, teamId);
  return key != null && !!leader && room.go[leader] === key;
}

/** What the leader's phone writes to go/{uid} to end the minigame now, with the points so far ("Skip event"). */
export function skipKey(ts: TeamState | undefined): string | null {
  return ts?.phase === 'playing' ? `skip:${ts.roundId}:${ts.attempt}` : null;
}

/** The acting leader asked to end the current minigame. */
export function leaderWantsSkip(room: Room, teamId: string): boolean {
  const key = skipKey(room.teamState[teamId]);
  const leader = actingLeader(room, teamId);
  return key != null && !!leader && room.go[leader] === key;
}

/** Has the acting leader tapped for the team's current step? */
export function leaderTapped(room: Room, teamId: string): boolean {
  const key = stepKey(room.teamState[teamId]);
  const leader = actingLeader(room, teamId);
  return key != null && !!leader && room.go[leader] === key;
}

/** On the trail: has the acting leader tapped "Start" for the team's stop? */
export function leaderStarted(room: Room, teamId: string): boolean {
  return room.teamState[teamId]?.phase === 'trail' && leaderTapped(room, teamId);
}

/** Who on a team has tapped for the current step. Only connected players count. */
export function teamTaps(room: Room, teamId: string) {
  const key = stepKey(room.teamState[teamId]);
  const online = membersOfTeam(room, teamId).filter((m) => m.connected);
  const tapped = online.filter((m) => key != null && room.go[m.id] === key);
  const leader = actingLeader(room, teamId);
  const waiting = online.filter((m) => !tapped.includes(m));
  return {
    ready: tapped.length,
    total: online.length,
    tappedIds: tapped.map((m) => m.id),
    waitingFor: waiting.map((m) => m.name),
    all: key != null && online.length > 0 && tapped.length === online.length,
    // Everyone but the acting leader has tapped (the leader may press Start).
    othersReady: key != null && waiting.every((m) => m.id === leader),
    // Not yet tapped, leaving out the acting leader.
    othersWaitingFor: waiting.filter((m) => m.id !== leader).map((m) => m.name),
  };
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
  if (room.state.phase === 'lobby') return null; // in the lobby, players pick their own team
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

// ---------- phases (each team on its own) ----------

function turnSeq(roundIndex: number, attempt: number) {
  return roundIndex * 100 + attempt;
}

/** Players on each active team (for rounds whose length depends on the teams). */
export function activeTeamSizes(room: Room): number[] {
  return activeTeamIds(room).map((t) => membersOfTeam(room, t).length);
}

/** How long this round's playing phase lasts in this room. */
export function playMsForRoom(room: Room, r: PlannedRound): number {
  return roundPlayMs(r, activeTeamSizes(room), room.meta.timerFactor ?? 1);
}

/**
 * A team starts a round's intro: pick its phone holder, clear its old score. No timer.
 * `returnTo` = a replay of a stop the team already did: its old score is kept
 * (kept/{team}/{round}, the better one counts) and afterwards it goes back to stop `returnTo`.
 */
export function buildStartTeamRound(room: Room, plan: PlannedRound[], teamId: string, roundIndex: number, attempt = 0, returnTo: number | null = null): Updates {
  const r = plan[roundIndex];
  const { holders, turns } = startRoundHolders(
    { [teamId]: membersOfTeam(room, teamId) }, room.turns, turnSeq(roundIndex, attempt),
  );
  const holder = holders[teamId];
  const u: Updates = {
    [`holders/${teamId}`]: holder ?? null,
    [`passed/${teamId}`]: null,
    [`passReq/${teamId}`]: null,
    [`subs/${r.slot.id}/${teamId}`]: null,
    [`attempts/${teamId}/${r.slot.id}`]: attempt,
    [`teamState/${teamId}`]: {
      phase: 'intro', roundIndex, roundId: r.slot.id, attempt,
      endsAt: null, pausedLeftMs: null, durationMs: 0, skipped: false, returnTo,
    } satisfies TeamState,
  };
  if (holder) u[`turns/${holder}`] = turns[holder];
  if (returnTo != null) {
    const best = betterSub(room.kept[teamId]?.[r.slot.id], room.subs[r.slot.id]?.[teamId]);
    if (best) u[`kept/${teamId}/${r.slot.id}`] = best;
  }
  return u;
}

function betterSub(a: Submission | undefined, b: Submission | undefined): Submission | undefined {
  if (!a?.done) return b?.done ? b : a;
  if (!b?.done) return a;
  return (b.score ?? 0) >= (a.score ?? 0) ? b : a;
}

/**
 * Round scores as they count: during and after a replay a team keeps the
 * better of its old score (kept/) and its new one. Use this for totals.
 */
export function countedSubs(room: Room): Room['subs'] {
  const out: Room['subs'] = { ...room.subs };
  for (const [teamId, byRound] of Object.entries(room.kept)) {
    for (const [roundId, old] of Object.entries(byRound ?? {})) {
      const best = betterSub(old, room.subs[roundId]?.[teamId]);
      if (best) out[roundId] = { ...out[roundId], [teamId]: best };
    }
  }
  return out;
}

/** A replay is over: the better score goes back into subs/ and kept/ is cleared. */
function finishReplay(room: Room, teamId: string): Updates {
  const u: Updates = {};
  for (const [roundId, old] of Object.entries(room.kept[teamId] ?? {})) {
    const now = room.subs[roundId]?.[teamId];
    const best = betterSub(old, now);
    if (best && best !== now) u[`subs/${roundId}/${teamId}`] = best;
    u[`kept/${teamId}/${roundId}`] = null;
  }
  return u;
}

// ---------- personal rooms (a player's own room from /play) ----------
// One team; the creator's phone is the host (it runs the engine) and leads the team.
// Every stop is open: the leader can start any stop in any order (it uses the replay
// flow: play it, then back to the trail); a stop counts as done once it has a score.

export const isPersonal = (room: Room) => !!room.meta.personal;

/** Plan indexes of the stops this team has a final score for (personal rooms show these as done). */
export function scoredStops(room: Room, plan: PlannedRound[], teamId: string): Set<number> {
  const subs = countedSubs(room);
  return new Set(plan.flatMap((r, i) => (subs[r.slot.id]?.[teamId]?.done ? [i] : [])));
}

/** The first stop from `from` on without a score (plan.length = none left). */
function nextUnscored(room: Room, plan: PlannedRound[], teamId: string, from: number): number {
  const scored = scoredStops(room, plan, teamId);
  let i = Math.max(0, from);
  while (i < plan.length && scored.has(i)) i++;
  return i;
}

/** The creator joined their personal room: one team with them as leader, then straight onto the trail. */
export function buildStartPersonalRoom(room: Room, plan: PlannedRound[], uid: string, style: { name: string; color: string; symbol: string }): Updates {
  if (room.state.phase !== 'lobby' || !room.players[uid]) return {};
  const team = { id: 't1', ...style };
  const withTeam: Room = { ...room, teams: { t1: team }, assign: { ...room.assign, [uid]: 't1' } };
  return { 'teams/t1': team, [`assign/${uid}`]: 't1', 'leaders/t1': uid, ...buildStartGame(withTeam, plan) };
}

// ---------- replaying a stop the team already did ----------

/** What the leader's phone writes to go/{uid} to play stop `roundId` again (changes once it starts). */
export function replayKey(room: Room, teamId: string, roundId: string): string {
  return `replay:${roundId}:${nextAttempt(room, teamId, roundId)}`;
}

/** The done stop the acting leader asked to play again (plan index), or null. */
export function replayRequest(room: Room, plan: PlannedRound[], teamId: string): number | null {
  const ts = room.teamState[teamId];
  const leader = actingLeader(room, teamId);
  const tap = leader ? room.go[leader] : undefined;
  if (!ts || (ts.phase !== 'trail' && ts.phase !== 'done') || !tap?.startsWith('replay:')) return null;
  const i = plan.findIndex((r) => tap === replayKey(room, teamId, r.slot.id));
  // Personal rooms: any stop can be started from the trail (every stop is open).
  return i >= 0 && (isPersonal(room) || stopStatus(ts, i) === 'done') ? i : null;
}

/**
 * After the end (final scores + overview), a team's leader asked to play a stop
 * again from the trail: reopen the game and start that replay. The game ends
 * again by itself once every team is done.
 */
export function buildReplayAfterEnd(room: Room, plan: PlannedRound[]): Updates | null {
  if (room.state.phase !== 'end' || room.state.paused) return null;
  for (const t of activeTeamIds(room)) {
    const i = replayRequest(room, plan, t);
    if (i != null) return { 'state/phase': 'game', ...buildStartReplay(room, plan, t, i) };
  }
  return null;
}

/** Start the replay: intro of stop `index`, then back to where the team was on the trail. */
export function buildStartReplay(room: Room, plan: PlannedRound[], teamId: string, index: number): Updates {
  const ts = room.teamState[teamId];
  const r = plan[index];
  if (!ts || !r) return {};
  const returnTo = ts.phase === 'done' ? plan.length : ts.roundIndex;
  return buildStartTeamRound(room, plan, teamId, index, nextAttempt(room, teamId, r.slot.id), returnTo);
}

/**
 * The attempt to use next time a team starts a round: 0 the first time,
 * one more than last time after that (fresh seed and multiplayer data).
 */
export function nextAttempt(room: Room, teamId: string, roundId: string): number {
  const last = room.attempts[teamId]?.[roundId];
  return last == null ? 0 : last + 1;
}

/** A team is on the trail (the main menu) at a stop, waiting for its leader to start it. */
export function buildTeamTrail(plan: PlannedRound[], teamId: string, roundIndex: number, attempt = 0): Updates {
  return {
    [`holders/${teamId}`]: null,
    [`teamState/${teamId}`]: {
      phase: 'trail', roundIndex, roundId: plan[roundIndex].slot.id, attempt,
      endsAt: null, pausedLeftMs: null, durationMs: 0, skipped: false,
    } satisfies TeamState,
  };
}

/** A team finished every round: it waits for the other teams. */
export function buildTeamDone(plan: PlannedRound[], teamId: string): Updates {
  return {
    [`holders/${teamId}`]: null,
    [`teamState/${teamId}`]: {
      phase: 'done', roundIndex: plan.length, roundId: null, attempt: 0,
      endsAt: null, pausedLeftMs: null, durationMs: 0, skipped: false,
    } satisfies TeamState,
  };
}

/** A team's place at stop `i`: on the trail there, or done after the last stop. */
function trailOrDone(room: Room, plan: PlannedRound[], teamId: string, i: number): Updates {
  if (isPersonal(room)) i = nextUnscored(room, plan, teamId, i); // stops played out of order are skipped
  return i < plan.length
    ? buildTeamTrail(plan, teamId, i, nextAttempt(room, teamId, plan[i].slot.id))
    : buildTeamDone(plan, teamId);
}

/** The host pressed Start: every team with players goes on the trail at stop `startAt` (normally 0). */
export function buildStartGame(room: Room, plan: PlannedRound[], startAt = 0): Updates {
  const u: Updates = { 'state/phase': 'game', 'state/paused': null, go: null };
  // Clear old team states (e.g. a /dev restart) one by one: Firebase does not
  // allow writing "teamState" and "teamState/t1" in the same update.
  for (const t of Object.keys(room.teamState)) u[`teamState/${t}`] = null;
  for (const t of activeTeamIds(room)) Object.assign(u, trailOrDone(room, plan, t, startAt));
  return u;
}

function teamPatch(teamId: string, patch: Partial<TeamState>): Updates {
  return Object.fromEntries(Object.entries(patch).map(([k, v]) => [`teamState/${teamId}/${k}`, v]));
}

/** What comes after a team's current step. Host "Start now" / "Move on" and the engine use this. */
export function buildTeamNext(room: Room, plan: PlannedRound[], teamId: string, now: number): Updates | null {
  const ts = room.teamState[teamId];
  if (!ts) return trailOrDone(room, plan, teamId, 0);
  const r = plan[ts.roundIndex];
  switch (ts.phase) {
    case 'trail':
      return r ? buildStartTeamRound(room, plan, teamId, ts.roundIndex, ts.attempt) : null;
    case 'intro': {
      if (!r) return null;
      const ms = playMsForRoom(room, r);
      return teamPatch(teamId, { phase: 'playing', endsAt: now + ms, pausedLeftMs: null, durationMs: ms });
    }
    case 'playing':
      return teamPatch(teamId, { phase: 'results', endsAt: null, pausedLeftMs: null, durationMs: 0 });
    case 'results':
      return ts.returnTo != null
        ? { ...finishReplay(room, teamId), ...trailOrDone(room, plan, teamId, ts.returnTo) }
        : trailOrDone(room, plan, teamId, ts.roundIndex + 1);
    case 'done':
      return null;
  }
}

/**
 * The host engine's automatic moves for one team (pure, so it can be tested).
 * `scoreInLongEnough`: the team's score has been in for a moment (the engine times that).
 */
export function buildTeamAuto(
  room: Room, plan: PlannedRound[], teamId: string, now: number,
  opts: { graceMs: number; scoreInLongEnough: boolean },
): Updates | null {
  if (room.state.phase !== 'game' || room.state.paused) return null;
  const ts = room.teamState[teamId];
  // A team that got its first player after the start begins at stop 1.
  if (!ts) return buildTeamNext(room, plan, teamId, now);
  if (!room.state.autoAdvance || ts.pausedLeftMs != null) return null;
  switch (ts.phase) {
    case 'trail':
    case 'results': {
      // The leader plays a done stop again / opens the stop / takes the team back to the map.
      const again = replayRequest(room, plan, teamId);
      if (again != null) return buildStartReplay(room, plan, teamId, again);
      return leaderTapped(room, teamId) ? buildTeamNext(room, plan, teamId, now) : null;
    }
    case 'intro':
      // The leader took the team back to the roadmap, or everyone is ready and the leader pressed Start.
      if (leaderWantsBack(room, teamId)) return buildBackToTrail(room, plan, teamId);
      return teamTaps(room, teamId).all ? buildTeamNext(room, plan, teamId, now) : null;
    case 'playing': {
      if (leaderWantsBack(room, teamId)) return buildBackToTrail(room, plan, teamId); // leader: "Back to roadmap"
      // Leader: "Skip event" (only once: afterwards endsAt is no longer ahead).
      if (leaderWantsSkip(room, teamId) && ts.endsAt != null && now < ts.endsAt) return buildEndNow(teamId, now);
      const timeUp = ts.endsAt != null && now >= ts.endsAt + opts.graceMs;
      return timeUp || (teamRoundDone(room, teamId) && opts.scoreInLongEnough)
        ? buildTeamNext(room, plan, teamId, now)
        : null;
    }
    case 'done': {
      const again = replayRequest(room, plan, teamId);
      return again != null ? buildStartReplay(room, plan, teamId, again) : null;
    }
  }
}

/** A team has played every round. */
export function teamDone(room: Room, teamId: string): boolean {
  return room.teamState[teamId]?.phase === 'done';
}

/** Every team with players has played every round (then the host engine ends the game). */
export function allTeamsDone(room: Room): boolean {
  const active = activeTeamIds(room);
  return active.length > 0 && active.every((t) => teamDone(room, t));
}

/** The end: final scoreboard and the Year Overview on every screen. */
export function buildEndGame(): Updates {
  return { 'state/phase': 'end', 'state/paused': null };
}

/** Skip a team's current round (from the trail, intro or playing): no points. */
export function buildSkipRound(room: Room, teamId: string): Updates {
  const ts = room.teamState[teamId];
  if (!ts?.roundId || ts.phase === 'results' || ts.phase === 'done') return {};
  return {
    ...teamPatch(teamId, { phase: 'results', endsAt: null, pausedLeftMs: null, durationMs: 0, skipped: true }),
    [`subs/${ts.roundId}/${teamId}`]: null,
  };
}

/** Play a team's current round again from its intro (its score for it is cleared). */
export function buildReplayRound(room: Room, plan: PlannedRound[], teamId: string): Updates {
  const ts = room.teamState[teamId];
  if (!ts || ts.phase === 'done' || ts.phase === 'trail') return {};
  const attempt = Math.max(ts.attempt + 1, nextAttempt(room, teamId, plan[ts.roundIndex].slot.id));
  return buildStartTeamRound(room, plan, teamId, ts.roundIndex, attempt, ts.returnTo ?? null);
}

/** End a team's minigame now. Phones report partial scores, then the engine moves on. */
export function buildEndNow(teamId: string, now: number): Updates {
  return teamPatch(teamId, { endsAt: now, pausedLeftMs: null });
}

export function buildPause(room: Room, teamId: string, now: number): Updates {
  const ts = room.teamState[teamId];
  if (!ts || ts.endsAt == null || ts.pausedLeftMs != null) return {};
  return teamPatch(teamId, { pausedLeftMs: timeLeftMs(ts, now) });
}

export function buildResume(room: Room, teamId: string, now: number): Updates {
  const ts = room.teamState[teamId];
  if (!ts || ts.pausedLeftMs == null) return {};
  return teamPatch(teamId, { endsAt: now + ts.pausedLeftMs, pausedLeftMs: null });
}

export function buildAddTime(room: Room, teamId: string, ms: number): Updates {
  const ts = room.teamState[teamId];
  if (!ts || ts.endsAt == null) return {};
  return ts.pausedLeftMs != null
    ? teamPatch(teamId, { pausedLeftMs: ts.pausedLeftMs + ms, durationMs: ts.durationMs + ms })
    : teamPatch(teamId, { endsAt: ts.endsAt + ms, durationMs: ts.durationMs + ms });
}

/** "Pause all": every running timer stops and no team moves on by itself. */
export function buildPauseAll(room: Room, now: number): Updates {
  const u: Updates = { 'state/paused': true };
  for (const t of Object.keys(room.teamState)) Object.assign(u, buildPause(room, t, now));
  return u;
}

/** "Resume all": every paused team (also ones paused on their own) carries on. */
export function buildResumeAll(room: Room, now: number): Updates {
  const u: Updates = { 'state/paused': null };
  for (const t of Object.keys(room.teamState)) Object.assign(u, buildResume(room, t, now));
  return u;
}

// ---------- phone holder ----------

/** Host picks a specific holder for a team. Their old progress is cleared. */
export function buildSetHolder(room: Room, teamId: string, uid: string): Updates {
  const ts = room.teamState[teamId];
  const seq = turnSeq(ts?.roundIndex ?? 0, ts?.attempt ?? 0);
  const u: Updates = {
    [`holders/${teamId}`]: uid,
    [`turns/${uid}`]: recordTurn(room.turns, uid, seq)[uid],
  };
  if (ts?.roundId) u[`subs/${ts.roundId}/${teamId}`] = null;
  return u;
}

/** Handle a player's "Pass to next person" request. */
export function buildPass(room: Room, teamId: string, passCountsAsTurn: boolean): Updates {
  const ts = room.teamState[teamId];
  const current = room.holders[teamId];
  const u: Updates = { [`passReq/${teamId}`]: null };
  if (!current) return u;
  const r = passHolder({
    members: membersOfTeam(room, teamId),
    turns: room.turns,
    current,
    passedThisRound: Object.keys(room.passed[teamId] ?? {}),
    seq: turnSeq(ts?.roundIndex ?? 0, ts?.attempt ?? 0),
    passCountsAsTurn,
  });
  u[`holders/${teamId}`] = r.holder;
  u[`passed/${teamId}`] = Object.fromEntries(r.passedThisRound.map((id) => [id, true]));
  for (const id of new Set([current, r.holder])) u[`turns/${id}`] = r.turns[id] ?? null;
  if (ts?.roundId) u[`subs/${ts.roundId}/${teamId}`] = null;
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

/**
 * `everyonePlays` rounds: every phone plays, but only the holder's phone
 * reports the score. If the holder goes offline (or left the team), hand
 * that job to a connected teammate. The team's progress is kept.
 */
export function buildReporterFailover(room: Room, plan: PlannedRound[]): Updates | null {
  const u: Updates = {};
  for (const t of activeTeamIds(room)) {
    const ts = room.teamState[t];
    if (!ts || (ts.phase !== 'intro' && ts.phase !== 'playing') || !plan[ts.roundIndex]?.def.everyonePlays) continue;
    const members = membersOfTeam(room, t);
    const holder = members.find((m) => m.id === room.holders[t]);
    if (holder?.connected) continue;
    const next = members.find((m) => m.connected);
    if (next && next.id !== room.holders[t]) u[`holders/${t}`] = next.id;
  }
  return Object.keys(u).length ? u : null;
}

/** How many online phones (all teams, or one team) have downloaded a round's code. */
export function readyCount(room: Room, roundId: string, teamId?: string): { ready: number; total: number } {
  const phones = playersList(room).filter((p) => p.connected && (teamId ? teamOf(room, p.id) === teamId : teamOf(room, p.id)));
  return { ready: phones.filter((p) => room.ready[p.id] === roundId).length, total: phones.length };
}

/** Every active team's saved results for a round (for a round's ResultView). */
export function teamRoundResults(room: Room, roundId: string): TeamRoundResult[] {
  return activeTeamIds(room).map((t) => ({
    teamId: t, name: room.teams[t].name, color: room.teams[t].color, symbol: room.teams[t].symbol,
    ...room.stats[roundId]?.[t],
  }));
}

// ---------- host tools (fixing things when something goes wrong) ----------
// The engine (useHostEngine) only reacts to taps that match a team's current
// step and to running timers, so after any of these the team simply waits
// on its new step: nothing is undone automatically.

/** Clear a team's per-round leftovers (holder, passes) before moving it. */
function clearTeamTurn(teamId: string): Updates {
  return { [`holders/${teamId}`]: null, [`passed/${teamId}`]: null, [`passReq/${teamId}`]: null };
}

/**
 * Host: put a team on the trail at stop `index` (earlier stops show as done,
 * later ones locked). Works from any phase; scores already earned are kept.
 * `index` = plan length puts the team at the finish (done).
 */
export function buildSendToStop(room: Room, plan: PlannedRound[], teamId: string, index: number): Updates {
  const i = Math.max(0, Math.min(plan.length, Math.floor(index)));
  return { ...clearTeamTurn(teamId), ...finishReplay(room, teamId), ...trailOrDone(room, plan, teamId, i) };
}

/** Host: start stop `index` for a team straight away (its intro, everyone taps "I'm ready"). */
export function buildStartStopNow(room: Room, plan: PlannedRound[], teamId: string, index: number): Updates {
  const r = plan[index];
  if (!r) return {};
  return { ...clearTeamTurn(teamId), ...finishReplay(room, teamId), ...buildStartTeamRound(room, plan, teamId, index, nextAttempt(room, teamId, r.slot.id)) };
}

/**
 * Host: back to the trail at the team's current stop (stuck in an intro,
 * a round or its results). A team that is done goes back to its last stop.
 * The stop can then be started again with a fresh attempt.
 */
export function buildBackToTrail(room: Room, plan: PlannedRound[], teamId: string): Updates {
  const ts = room.teamState[teamId];
  if (!plan.length) return {};
  const i = !ts ? 0 : ts.returnTo != null ? ts.returnTo : Math.min(ts.roundIndex, plan.length - 1);
  return buildSendToStop(room, plan, teamId, i);
}

/** A score written by the host (shown like a normal result). */
function hostResult(room: Room, roundId: string, teamId: string, score: number, now: number): Updates {
  const s = clampScore(score);
  const prevBest = room.stats[roundId]?.[teamId]?.best?.score;
  const u: Updates = {
    [`subs/${roundId}/${teamId}`]: { by: room.meta.hostUid, at: now, score: s, done: true, detail: 'Score set by the host' },
    [`stats/${roundId}/${teamId}/latest/score`]: s,
    [`kept/${teamId}/${roundId}`]: null, // the host's score is the one that counts
  };
  if (prevBest == null || s >= prevBest) u[`stats/${roundId}/${teamId}/best/score`] = s;
  return u;
}

/**
 * Host: a round broke. Give the team `score` (0-100) for its current stop
 * and put it on the trail at the next stop (or done after the last one).
 */
export function buildMarkDone(room: Room, plan: PlannedRound[], teamId: string, score: number, now: number): Updates {
  const ts = room.teamState[teamId];
  const i = ts ? ts.roundIndex : 0;
  const r = plan[i];
  if (!r || ts?.phase === 'done') return {};
  // During a replay the team goes back to where it was; the host's score wins over the kept one.
  if (ts?.returnTo != null) return { ...clearTeamTurn(teamId), ...trailOrDone(room, plan, teamId, ts.returnTo), ...hostResult(room, r.slot.id, teamId, score, now) };
  return { ...hostResult(room, r.slot.id, teamId, score, now), ...buildSendToStop(room, plan, teamId, i + 1) };
}

/**
 * Host: change a team's score for one round (0-100), or clear it (null).
 * This is the score the totals use; the round's saved latest/best follow it.
 */
export function buildSetRoundScore(room: Room, teamId: string, roundId: string, score: number | null, now: number): Updates {
  if (score == null || !Number.isFinite(score)) {
    return { [`subs/${roundId}/${teamId}`]: null, [`stats/${roundId}/${teamId}`]: null, [`kept/${teamId}/${roundId}`]: null };
  }
  return hostResult(room, roundId, teamId, score, now);
}

/** Host: set a team's manual bonus/penalty points (added to its total). */
export function buildSetAdjust(teamId: string, points: number): Updates {
  return { [`adjust/${teamId}`]: Number.isFinite(points) ? Math.round(points) : 0 };
}

/** Host: after "End game", go back to the game with everything kept. */
export function buildReopenGame(): Updates {
  return { 'state/phase': 'game', 'state/paused': null };
}

/**
 * Host: back to the lobby. Players, teams and leaders stay; every score,
 * team step and tap is cleared. (Also wipe net/{code}: see resetRoomToLobby in api.ts.)
 */
export function buildResetToLobby(): Updates {
  return {
    'state/phase': 'lobby', 'state/paused': null,
    teamState: null, subs: null, stats: null, adjust: null, holders: null, turns: null,
    passed: null, passReq: null, teamReq: null, go: null, attempts: null, kept: null,
  };
}

/** Host: timer speed for rounds that start from now on (1 = normal, 0.5 = half as long). */
export function buildSetTimerFactor(factor: number): Updates {
  return Number.isFinite(factor) && factor > 0 ? { 'meta/timerFactor': factor } : {};
}

// ----- members -----

/**
 * Host: remove a player from the room. Their phone shows "You were removed
 * by the host" and they can join again with the code. If they held the
 * team's phone, it passes to a teammate.
 */
export function buildKickPlayer(room: Room, uid: string, passCountsAsTurn: boolean): Updates {
  const u: Updates = {
    [`players/${uid}`]: null, [`assign/${uid}`]: null, [`go/${uid}`]: null,
    [`ready/${uid}`]: null, [`turns/${uid}`]: null, [`teamReq/${uid}`]: null,
  };
  const team = teamOf(room, uid);
  if (team && room.leaders[team] === uid) u[`leaders/${team}`] = null;
  if (team && room.holders[team] === uid) {
    const passed = buildPass(room, team, passCountsAsTurn);
    delete passed[`passReq/${team}`];
    delete passed[`turns/${uid}`];
    // Nobody else on the team: no holder.
    if (passed[`holders/${team}`] === uid) passed[`holders/${team}`] = null;
    Object.assign(u, passed);
  }
  return u;
}

/** Host: fix a player's name (1-20 characters). */
export function buildRenamePlayer(uid: string, name: string): Updates {
  const n = name.trim().slice(0, 20);
  return n ? { [`players/${uid}/name`]: n } : {};
}

/**
 * Host: mark a player offline (a "ghost" whose phone died without saying so).
 * Taps are then not waited for. A phone that is really online marks itself
 * online again when it reconnects.
 */
export function buildMarkOffline(room: Room, uid: string): Updates {
  return room.players[uid] ? { [`players/${uid}/connected`]: false } : {};
}

// ----- teams -----

/** Host: add a new empty team (the next unused name/colour from the config). */
export function buildAddTeam(room: Room, styles: { name: string; color: string; symbol: string }[]): Updates {
  const ids = teamIds(room);
  const n = ids.reduce((m, id) => Math.max(m, Number(id.slice(1)) || 0), 0) + 1;
  const used = new Set(ids.map((id) => room.teams[id].name));
  const style = styles.find((s) => !used.has(s.name)) ?? { name: `Team ${n}`, color: '#999999', symbol: String(n) };
  return { [`teams/t${n}`]: { id: `t${n}`, ...style } };
}

/**
 * Lobby: apply the players' own team picks (teamReq). Join = move onto that
 * team; 'new' = make the next team from the config and lead it (nothing
 * happens if they are already alone on a team, or every config team is used).
 * A team left empty by a move is removed. Every request is cleared.
 */
export function buildTeamRequests(room: Room, styles: { name: string; color: string; symbol: string }[]): Updates | null {
  const uids = Object.keys(room.teamReq);
  if (!uids.length) return null;
  const u: Updates = {};
  // Work on a copy, so several requests in one go see each other.
  const work: Room = { ...room, teams: { ...room.teams }, assign: { ...room.assign } };
  for (const uid of uids.sort((a, b) => (room.teamReq[a]?.at ?? 0) - (room.teamReq[b]?.at ?? 0))) {
    u[`teamReq/${uid}`] = null;
    const want = room.teamReq[uid]?.want;
    if (room.state.phase !== 'lobby' || !work.players[uid] || !want) continue;
    const old = teamOf(work, uid);
    let to: string | null = null;
    if (want === 'new') {
      const alone = old != null && membersOfTeam(work, old).length === 1;
      if (alone || teamIds(work).length >= styles.length) continue;
      const added = buildAddTeam(work, styles);
      const [path, info] = Object.entries(added)[0];
      to = path.slice('teams/'.length);
      work.teams[to] = info as Room['teams'][string];
      u[path] = info;
      u[`leaders/${to}`] = uid;
    } else if (work.teams[want] && want !== old) {
      to = want;
    }
    if (!to) continue;
    work.assign[uid] = to;
    u[`assign/${uid}`] = to;
    // The team they left is empty now: remove it.
    if (old && membersOfTeam(work, old).length === 0) {
      delete work.teams[old];
      u[`teams/${old}`] = null;
      u[`leaders/${old}`] = null;
    }
  }
  return u;
}

/** Host: delete a team with nobody on it. Returns {} if it still has players. */
export function buildDeleteTeam(room: Room, teamId: string): Updates {
  if (!room.teams[teamId] || Object.values(room.assign).includes(teamId)) return {};
  const u: Updates = { [`teams/${teamId}`]: null };
  for (const branch of ['teamState', 'leaders', 'holders', 'adjust', 'passed', 'passReq', 'attempts']) u[`${branch}/${teamId}`] = null;
  return u;
}

/** Host: rename a team (1-30 characters). */
export function buildRenameTeam(teamId: string, name: string): Updates {
  const n = name.trim().slice(0, 30);
  return n ? { [`teams/${teamId}/name`]: n } : {};
}

// ----- who is holding things up -----

export interface PlayerStatus {
  online: boolean;
  /** The player's last tap, e.g. "I'm ready · Hike" (or null: no tap yet). */
  lastTap: string | null;
  /** That tap is for the team's current step (it counts). */
  tapCounts: boolean;
  /** The stop whose code their phone has downloaded (or null). */
  downloaded: string | null;
}

const TAP_LABEL: Record<string, string> = { trail: 'Start', intro: "I'm ready", results: 'Continue' };

/** For the host: is this player online, what did they tap last, what has their phone loaded. */
export function playerStatus(room: Room, plan: PlannedRound[], uid: string): PlayerStatus {
  const stopName = (id: string | undefined) => plan.find((r) => r.slot.id === id)?.slot.stop ?? id ?? null;
  const go = room.go[uid];
  const [roundId, , phase] = go?.split(':') ?? [];
  const team = teamOf(room, uid);
  return {
    online: room.players[uid]?.connected !== false,
    lastTap: go ? `${TAP_LABEL[phase] ?? phase} · ${stopName(roundId)}` : null,
    tapCounts: !!go && !!team && go === stepKey(room.teamState[team]),
    downloaded: room.ready[uid] ? stopName(room.ready[uid]) : null,
  };
}
