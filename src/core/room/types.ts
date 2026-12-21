// Shape of a room in the Realtime Database: rooms/{code}/...
import type { Assignments, TeamInfo, Turns } from '../teams';

export type Phase = 'lobby' | 'intro' | 'playing' | 'results' | 'final' | 'end';

export interface RoomMeta {
  hostUid: string;
  createdAt: number;
  seed: string;
  timerFactor: number; // 1 normally, smaller in /dev/simulate
}

export interface RoomState {
  phase: Phase;
  roundIndex: number;           // index into getPlan()
  roundId: string | null;
  attempt: number;              // goes up on "replay round"
  endsAt: number | null;        // server time when the phase ends
  pausedLeftMs: number | null;  // set while paused
  durationMs: number;           // full length of the current phase (incl. +30s)
  skipped: boolean;             // current round was skipped by the host
  autoAdvance: boolean;         // move to the next phase when the timer ends
}

export interface PlayerEntry {
  name: string;
  joinedAt: number;
  connected: boolean;
}

/** Written by the team's phone holder during a round. */
export interface Submission {
  by: string;
  at: number;
  progress?: number;
  score?: number;
  detail?: string;
  done?: boolean;
}

export interface Room {
  meta: RoomMeta;
  state: RoomState;
  players: Record<string, PlayerEntry>;
  teams: Record<string, TeamInfo>;
  assign: Assignments;
  holders: Record<string, string>;             // teamId -> uid
  turns: Turns;
  passed: Record<string, Record<string, true>>; // teamId -> uids who passed this round
  passReq: Record<string, { from: string; at: number }>;
  subs: Record<string, Record<string, Submission>>; // roundId -> teamId -> submission
  adjust: Record<string, number>;              // teamId -> manual points
  final: Record<string, { by: string; at: number }>; // teamId -> solved
}

/** Fill in missing branches (Firebase drops empty objects). */
export function normalizeRoom(raw: any): Room | null {
  if (!raw?.meta || !raw?.state) return null;
  return {
    meta: raw.meta,
    state: raw.state,
    players: raw.players ?? {},
    teams: raw.teams ?? {},
    assign: raw.assign ?? {},
    holders: raw.holders ?? {},
    turns: raw.turns ?? {},
    passed: raw.passed ?? {},
    passReq: raw.passReq ?? {},
    subs: raw.subs ?? {},
    adjust: raw.adjust ?? {},
    final: raw.final ?? {},
  };
}
