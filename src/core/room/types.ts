// Shape of a room in the Realtime Database: rooms/{code}/...
import type { Assignments, TeamInfo, Turns } from '../teams';
import type { RoundResult } from '../../rounds/types';

/** The whole room: lobby, then every team plays at its own pace, then the end (scores + Year Overview). */
export type Phase = 'lobby' | 'game' | 'end';

/**
 * One team's step. `trail`: on the main menu at its next stop (the leader
 * starts it); then that round's intro / playing / results; `done` after the
 * last round (waiting for the other teams).
 */
export type TeamPhase = 'trail' | 'intro' | 'playing' | 'results' | 'done';

export interface RoomMeta {
  hostUid: string;
  createdAt: number;
  seed: string;
  timerFactor: number; // 1 normally, smaller in /dev/simulate
  personal?: boolean;  // a player's own room made on /play: one team, every stop open, the creator's phone is the host
}

/** Room-wide state. Each team's own progress is in TeamState. */
export interface RoomState {
  phase: Phase;
  autoAdvance: boolean;  // teams move on by themselves (all tapped / time up)
  soundOff?: boolean;    // host pressed "Stop all sound" (rounds get muted=true)
  paused?: boolean;      // host pressed "Pause all": every timer and every automatic move waits
}

/** Where one team is: rooms/{code}/teamState/{teamId}. */
export interface TeamState {
  phase: TeamPhase;
  roundIndex: number;           // index into getPlan() (the stop the team is at; plan length when done)
  roundId: string | null;       // null when done
  attempt: number;              // goes up on "replay round"
  endsAt: number | null;        // server time when the timer ends (null = no timer)
  pausedLeftMs: number | null;  // set while paused
  durationMs: number;           // full length of the timer (incl. +30s)
  skipped: boolean;             // this round was skipped by the host
  returnTo?: number | null;     // replaying a stop it already did: where the team goes back to afterwards (its real next stop; plan length = done)
}

/** Anything with a countdown (a TeamState). */
export interface Timed { endsAt: number | null; pausedLeftMs: number | null }

export interface PlayerEntry {
  name: string;
  joinedAt: number;
  connected: boolean;
}

/** Somebody who only watches: never on a team, never waited for, not in `players`. */
export interface SpectatorEntry extends PlayerEntry {
  watching?: string | null; // uid of the player whose screen they see (that phone then sends it)
}

/** Written by the team's phone holder during a round. */
export interface Submission {
  by: string;
  at: number;
  progress?: number;
  score?: number;
  detail?: string;
  note?: string;   // short live line for the host, e.g. "3/4 alive"
  done?: boolean;
}

export interface Room {
  meta: RoomMeta;
  state: RoomState;
  players: Record<string, PlayerEntry>;
  spectators: Record<string, SpectatorEntry>;  // uid -> people who only watch (their own node, so no player logic sees them)
  teams: Record<string, TeamInfo>;
  assign: Assignments;
  holders: Record<string, string>;             // teamId -> uid
  turns: Turns;
  passed: Record<string, Record<string, true>>; // teamId -> uids who passed this round
  passReq: Record<string, { from: string; at: number }>;
  teamReq: Record<string, TeamRequest>;        // uid -> a player's "join this team" / "make a new team" tap in the lobby (the host engine applies it)
  subs: Record<string, Record<string, Submission>>; // roundId -> teamId -> submission
  adjust: Record<string, number>;              // teamId -> manual points
  leaders: Record<string, string>;             // teamId -> uid the host made team leader (host-only)
  ready: Record<string, string>;               // uid -> id of the round their phone has downloaded
  stats: Record<string, Record<string, SavedStats>>; // roundId -> teamId -> latest/best (kept on Replay)
  teamState: Record<string, TeamState>;        // teamId -> where the team is
  go: Record<string, string>;                  // uid -> step key they tapped (trail start / I'm ready / Continue)
  attempts: Record<string, Record<string, number>>; // teamId -> roundId -> last attempt started (so a stop played again gets clean multiplayer data)
  kept: Record<string, Record<string, Submission>>; // teamId -> roundId -> the score from before a replay (the better one counts; host-only)
}

/** Lobby: a player picks their own team. `want` = a team id, or 'new' = make a new team (they lead it). */
export interface TeamRequest {
  want: string;
  at: number;
}

/** A team's saved results for one round. Replay does not clear these. */
export interface SavedStats {
  latest?: RoundResult;
  best?: RoundResult; // highest score so far (ties: the newer one)
}

/** Fill in missing branches (Firebase drops empty objects). */
export function normalizeRoom(raw: any): Room | null {
  if (!raw?.meta || !raw?.state) return null;
  return {
    meta: raw.meta,
    state: raw.state,
    players: namedOnly(raw.players),
    spectators: namedOnly(raw.spectators),
    teams: raw.teams ?? {},
    assign: raw.assign ?? {},
    holders: raw.holders ?? {},
    turns: raw.turns ?? {},
    passed: raw.passed ?? {},
    passReq: raw.passReq ?? {},
    teamReq: raw.teamReq ?? {},
    subs: raw.subs ?? {},
    adjust: raw.adjust ?? {},
    leaders: raw.leaders ?? {},
    ready: raw.ready ?? {},
    stats: raw.stats ?? {},
    teamState: raw.teamState ?? {},
    go: raw.go ?? {},
    attempts: raw.attempts ?? {},
    kept: raw.kept ?? {},
  };
}

/** Players without a name are leftovers (e.g. a removed phone marking itself offline): ignore them. */
function namedOnly<P extends PlayerEntry>(players: Record<string, P> | undefined): Record<string, P> {
  return Object.fromEntries(Object.entries(players ?? {}).filter(([, p]) => typeof p?.name === 'string'));
}
