// The shared timeline (every team in lockstep), turn order, judge and
// "Skip my turn". Pure: no React, no network.
import { makeRng } from '../../../ui/rng';
import type { NetPlayer } from '../../types';
import type { TorontoContent } from '../content';

type TimingSource = Pick<TorontoContent, 'turnSeconds' | 'getReadySeconds' | 'countdownSeconds' | 'endSeconds' | 'graceMs'>;

// ---------------------------------------------------------------- timeline

export interface Timeline {
  turns: number;
  readyMs: number;     // get ready before each turn (recap, who's next, 3-2-1)
  playMs: number;      // one turn
  countdownMs: number; // the end of get-ready shows 3, 2, 1
  endMs: number;       // after the last turn
  graceMs: number;     // after a turn: GOT IT still counts this long
  totalMs: number;
}

/** Turns = size of the largest team (smaller teams wrap from the front). */
export function turnCount(teamSizes: readonly number[]): number {
  return Math.max(1, ...teamSizes);
}

/** Play time the round needs at normal speed. */
export function naturalMs(c: TimingSource, turns: number): number {
  return Math.max(1, turns) * (c.getReadySeconds + c.turnSeconds) * 1000 + c.endSeconds * 1000;
}

/** The timeline, shrunk evenly if the round gets less time than it needs (fast dev timers). */
export function makeTimeline(c: TimingSource, turns: number, durationMs: number): Timeline {
  const natural = naturalMs(c, turns);
  const f = durationMs > 0 && durationMs < natural ? durationMs / natural : 1;
  const readyMs = c.getReadySeconds * 1000 * f;
  const playMs = c.turnSeconds * 1000 * f;
  const endMs = c.endSeconds * 1000 * f;
  return {
    turns: Math.max(1, turns), readyMs, playMs, endMs,
    countdownMs: Math.min(c.countdownSeconds * 1000, readyMs / 2),
    graceMs: Math.min(c.graceMs, readyMs / 3),
    totalMs: Math.max(1, turns) * (readyMs + playMs) + endMs,
  };
}

export type Moment =
  | { kind: 'ready'; turn: number; leftMs: number }  // before turn `turn` starts
  | { kind: 'play'; turn: number; leftMs: number; inMs: number }
  | { kind: 'end'; leftMs: number }                  // after the last turn
  | { kind: 'done' };

/** When turn `k` starts (ms of play). */
export const playStartMs = (tl: Timeline, k: number) => k * (tl.readyMs + tl.playMs) + tl.readyMs;

/** Where everyone is at `elapsed` ms of play. */
export function momentAt(tl: Timeline, elapsed: number): Moment {
  const step = tl.readyMs + tl.playMs;
  const turn = Math.floor(Math.max(0, elapsed) / step);
  if (turn >= tl.turns) {
    const left = tl.totalMs - elapsed;
    return left > 0 ? { kind: 'end', leftMs: left } : { kind: 'done' };
  }
  const inStep = Math.max(0, elapsed) - turn * step;
  return inStep < tl.readyMs
    ? { kind: 'ready', turn, leftMs: tl.readyMs - inStep }
    : { kind: 'play', turn, leftMs: step - inStep, inMs: inStep - tl.readyMs };
}

/** Turns that have started so far (their cards have been seen). */
export function turnsStarted(m: Moment, tl: Timeline): number {
  if (m.kind === 'play') return m.turn + 1;
  if (m.kind === 'ready') return m.turn;
  return tl.turns;
}

export type MarkWindow = 'open' | 'grace' | 'closed';

/** Can turn `k`'s words be marked right now? 'grace' = only GOT IT, just after time ran out. */
export function markWindow(tl: Timeline, k: number, elapsed: number): MarkWindow {
  const start = playStartMs(tl, k);
  const end = start + tl.playMs;
  if (elapsed >= start && elapsed < end) return 'open';
  if (elapsed >= end && elapsed < end + tl.graceMs) return 'grace';
  return 'closed';
}

/** The turn whose words can be marked now (playing, or in its grace second), or null. */
export function liveTurn(tl: Timeline, elapsed: number): { turn: number; window: MarkWindow } | null {
  const m = momentAt(tl, elapsed);
  if (m.kind === 'play') return { turn: m.turn, window: 'open' };
  const prev = m.kind === 'ready' ? m.turn - 1 : m.kind === 'end' ? tl.turns - 1 : -1;
  if (prev >= 0 && markWindow(tl, prev, elapsed) === 'grace') return { turn: prev, window: 'grace' };
  return null;
}

// ---------------------------------------------------------------- turn order

/** Who guesses on each turn (`seq[k]`), with their names. Saved once per team. */
export interface TeamPlan { seq: string[]; names: string[] }

/** Each team's own seeded order of its members. */
export function makeOrder(seed: string, teamId: string, memberIds: readonly string[]): string[] {
  return makeRng(`${seed}:${teamId}:order`).shuffle([...memberIds].sort());
}

/** Everyone once, then the front of the order again until `turns` are filled. */
export function makePlan(order: readonly string[], names: Record<string, string>, turns: number): TeamPlan {
  const seq = order.length ? Array.from({ length: turns }, (_, k) => order[k % order.length]) : [];
  return { seq, names: seq.map((id) => names[id] ?? '?') };
}

/** A saved plan from shared data, or null if it is missing or broken. */
export function readPlan(v: unknown): TeamPlan | null {
  const p = v as Partial<TeamPlan> | null;
  if (!p || typeof p !== 'object') return null;
  const seq = Object.values(p.seq ?? {}).filter((x): x is string => typeof x === 'string');
  if (!seq.length) return null;
  const names = Object.values(p.names ?? {}).map(String);
  return { seq, names: seq.map((_, i) => names[i] ?? '?') };
}

/**
 * The judge for turn `k`: the next person up. If they are offline (or left),
 * the next connected teammate after them. Null = nobody else, so the guesser's
 * phone shows the tap halves.
 */
export function judgeFor(plan: TeamPlan, k: number, teammates: readonly NetPlayer[]): string | null {
  const guesser = plan.seq[k];
  const online = new Set(teammates.filter((m) => m.connected).map((m) => m.id));
  const candidates = [...plan.seq.slice(k + 1), ...plan.seq.slice(0, k), ...teammates.map((m) => m.id)];
  return candidates.find((id) => id !== guesser && online.has(id)) ?? null;
}

/**
 * "Skip my turn": the guesser of turn `k` swaps with the next turn that is
 * somebody else's. On the last turns, the teammate with the fewest turns takes
 * it instead. Returns undefined if nothing changes.
 */
export function skipTurn(plan: TeamPlan, k: number, who: string, teammates: readonly NetPlayer[]): TeamPlan | undefined {
  if (plan.seq[k] !== who) return undefined;
  const seq = [...plan.seq], names = [...plan.names];
  const j = seq.findIndex((id, i) => i > k && id !== who);
  if (j > k) {
    [seq[k], seq[j]] = [seq[j], seq[k]];
    [names[k], names[j]] = [names[j], names[k]];
    return { seq, names };
  }
  const count = (id: string) => seq.filter((x) => x === id).length;
  const other = teammates.filter((m) => m.id !== who && m.connected).sort((a, b) => count(a.id) - count(b.id))[0];
  if (!other) return undefined;
  seq[k] = other.id;
  names[k] = other.name;
  return { seq, names };
}
