// The team's shared progress and every change to it. Pure: the Game runs
// these inside net.updateShared, so they must not touch anything else.
// Times are net.roundElapsedMs() (same on every phone, stops while paused).
import type { NetPlayer, RoundResult } from '../../types';
import type { SeniorSendoffContent } from '../content';

export const SHARED_KEY = 'sa'; // the team's progress
export const POS_KEY = 'pos'; // last saved spot of the senior in the maze

/** 1-3 = questions, 4 = maze, 5 = every senior made it. */
export type Part = 1 | 2 | 3 | 4 | 5;
export type Found = { id: string; by: string };
export type Delivered = { s: number; at: number; by: string };

export interface TeamState {
  part: Part;
  partAt: number; // when the current part started
  found: Found[][]; // [part1 names, part2 words, part3 names]
  revealed: number[]; // parts (1-3) whose answers were shown (moved on without them)
  turn: number; // maze turn number (one player per turn)
  turnAt: number;
  senior: number; // which senior is walking now (index into content.maze.seniors)
  seniorAt: number;
  delivered: Delivered[];
}

/** Where the senior is. `n` counts steps, so the newest report wins. */
export interface Pos { s: number; n: number; x: number; y: number }

export function newState(): TeamState {
  return { part: 1, partAt: 0, found: [[], [], []], revealed: [], turn: 0, turnAt: 0, senior: 0, seniorAt: 0, delivered: [] };
}

/** Shared values may come back from Firebase with empty arrays missing. */
export function readState(v: unknown): TeamState {
  const s = { ...newState(), ...(v as Partial<TeamState> | null ?? {}) };
  const f = (s.found ?? []) as Found[][];
  s.found = [0, 1, 2].map((i) => Object.values(f[i] ?? {}) as Found[]);
  s.revealed = Object.values(s.revealed ?? {}) as number[];
  s.delivered = Object.values(s.delivered ?? {}) as Delivered[];
  return s;
}

/** How many answers each question part has. */
export function partTotals(c: SeniorSendoffContent): number[] {
  return [c.part1.answers.length, c.part2.words.length, c.part3.answers.length];
}

/** Move from `part` to the next one (only if the team is still on it). */
export function advance(cur: TeamState, part: Part, now: number, reveal: boolean): TeamState | undefined {
  if (cur.part !== part || part >= 4) return undefined;
  const next: TeamState = { ...cur, part: (part + 1) as Part, partAt: now };
  if (reveal) next.revealed = [...cur.revealed, part];
  if (next.part === 4) Object.assign(next, { turn: 0, turnAt: now, senior: 0, seniorAt: now });
  return next;
}

/** A new answer for a question part; moves on when the part is complete. */
export function addFound(c: SeniorSendoffContent, cur: TeamState, part: 1 | 2 | 3, id: string, by: string, now: number): TeamState | undefined {
  if (cur.part !== part) return undefined;
  const list = cur.found[part - 1];
  if (list.some((f) => f.id === id)) return undefined;
  const found = cur.found.map((l, i) => (i === part - 1 ? [...l, { id, by }] : l));
  const next = { ...cur, found };
  return found[part - 1].length >= partTotals(c)[part - 1] ? advance(next, part, now, false) : next;
}

/** The senior reached their college: next senior, next player. */
export function deliver(c: SeniorSendoffContent, cur: TeamState, senior: number, by: string, now: number): TeamState | undefined {
  if (cur.part !== 4 || cur.senior !== senior) return undefined;
  return nextSenior(c, { ...cur, delivered: [...cur.delivered, { s: senior, at: now, by }] }, now);
}

/** The leader skips this senior (stuck in the maze): no points for them, on to the next one. */
export function skipSenior(c: SeniorSendoffContent, cur: TeamState, senior: number, now: number): TeamState | undefined {
  if (cur.part !== 4 || cur.senior !== senior) return undefined;
  return nextSenior(c, cur, now);
}

/** Next senior, next player; after the last one the maze is over. */
function nextSenior(c: SeniorSendoffContent, cur: TeamState, now: number): TeamState {
  const last = cur.senior + 1 >= c.maze.seniors.length;
  return {
    ...cur, senior: cur.senior + 1, seniorAt: now, turn: cur.turn + 1, turnAt: now,
    ...(last ? { part: 5 as Part, partAt: now } : {}),
  };
}

/** The turn ran out: the same senior goes to the next player. */
export function passTurn(cur: TeamState, turn: number, now: number): TeamState | undefined {
  if (cur.part !== 4 || cur.turn !== turn) return undefined;
  return { ...cur, turn: turn + 1, turnAt: now };
}

/**
 * Who steers on this turn: players take turns in a fixed order (by id, the
 * same on every phone); an offline player is skipped, so if the steering
 * phone goes offline the next online teammate takes over.
 */
export function steererFor(turn: number, players: NetPlayer[]): NetPlayer | null {
  const order = [...players].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (let k = 0; k < order.length; k++) {
    const p = order[(turn + k) % order.length];
    if (p.connected) return p;
  }
  return null;
}

/**
 * The arrow helper shows once the current senior has been walking for
 * `afterMs` (seniorAt is shared, so every phone agrees). A new senior starts
 * from 0 again; passing the senior on does not.
 */
export function hintShows(st: TeamState, now: number, afterMs: number): boolean {
  return st.part === 4 && now - st.seniorAt >= afterMs;
}

/** The newest known spot of a senior from every report (default: the start). */
export function bestPos(senior: number, reports: unknown[], start: { x: number; y: number }): Pos {
  let best: Pos = { s: senior, n: 0, x: start.x, y: start.y };
  for (const r of reports) {
    const p = r as Pos | null;
    if (p && typeof p === 'object' && p.s === senior && typeof p.n === 'number' && p.n > best.n) best = p;
  }
  return best;
}

/** Score 0-100: questions answered + seniors delivered (no points for time). */
export function scoreOf(c: SeniorSendoffContent, st: TeamState): number {
  const totals = partTotals(c);
  const pt = c.points;
  const share = (i: number) => (totals[i] ? Math.min(1, st.found[i].length / totals[i]) : 1);
  const n = c.maze.seniors.length;
  const delivered = n ? st.delivered.length / n : 1;
  const score = pt.part1 * share(0) + pt.part2 * share(1) + pt.part3 * share(2) + pt.maze * delivered;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function resultOf(c: SeniorSendoffContent, st: TeamState, elapsedMs: number): RoundResult {
  const [names, words, missed] = st.found.map((l) => l.length);
  const delivered = st.delivered.length;
  const secs = Math.round((st.part === 5 ? st.partAt : elapsedMs) / 1000);
  const awards = st.delivered.map((d) => {
    const s = c.maze.seniors[d.s];
    return `🎓 ${d.by} led ${s?.name} to ${s?.college}`.slice(0, 60);
  }).slice(0, 6);
  return {
    score: scoreOf(c, st),
    detail: `${names + missed} names, ${words} words, ${delivered}/${c.maze.seniors.length} at college`,
    stats: { names, words, missed, delivered, secs },
    awards,
  };
}
