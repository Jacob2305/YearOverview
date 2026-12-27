// Pure round logic: each player's saved answers, which question they are on,
// whether they passed, team totals and the final result. No React, no network.
//
// Each player goes at their own pace: all questions once, then (if under the
// pass mark) back to the questions where a better answer is still possible.
import type { NetPlayer, RoundResult } from '../../types';
import type { KrillionContent, Tier } from '../content';

export type TierOrMiss = Tier | 'miss';

/** The rules the logic needs, taken from content.ts and the played prompts. */
export interface Rules {
  promptIds: string[]; // played prompts, in order
  passPoints: number;  // points a player needs to pass
  topPoints: number;   // the most one answer can score (no retry once reached)
  maxTries: number;    // answers or skips per question
}

export function rulesFor(c: Pick<KrillionContent, 'points' | 'passPoints' | 'maxTries'>, promptIds: string[]): Rules {
  return { promptIds, passPoints: c.passPoints, topPoints: Math.max(...Object.values(c.points)), maxTries: c.maxTries };
}

// ---------------------------------------------------------------- saved answers
// Each player writes only their own key `p-<playerId>` in the team's shared
// values. Firebase-safe: plain objects keyed by prompt id, strings and numbers.

/** One try at a question. `key` says what was tried ('' = skipped). */
export interface Attempt { key: string; t: string; k: TierOrMiss; p: number }

/** A question as a player has played it: their best answer and their tries. */
export interface PromptRecord {
  t: string;        // best answer's text ('' = nothing yet)
  k: TierOrMiss;    // best answer's tier
  p: number;        // best points (what counts)
  n: number;        // tries used
  g?: string[];     // keys of the answers given (no repeats allowed)
}

export interface PlayerRecord {
  n: string;                         // name
  a?: Record<string, PromptRecord>;  // by prompt id
  l?: number;                        // index of the last question tried (for the retry order)
}

export const recordKey = (playerId: string) => `p-${playerId}`;

/** The answers already given for a question (Firebase may hand an array back as an object). */
export function triedKeys(rec: PromptRecord | undefined): string[] {
  const g = rec?.g as unknown;
  if (!g) return [];
  return (Array.isArray(g) ? g : Object.values(g as object)).filter((x): x is string => typeof x === 'string');
}

/** True if this answer was already given for this question. */
export const alreadyTried = (rec: PlayerRecord | null | undefined, promptId: string, key: string) =>
  !!key && triedKeys(rec?.a?.[promptId]).includes(key);

/**
 * The record with one more try at question `index`, or undefined if that try
 * is not allowed (no tries left, already at top points, or a repeat answer).
 * The question keeps its best points.
 */
export function addTry(current: PlayerRecord | null, name: string, rules: Rules, index: number, attempt: Attempt): PlayerRecord | undefined {
  const id = rules.promptIds[index];
  if (!id) return undefined;
  const prev = current?.a?.[id];
  const used = prev?.n ?? 0;
  if (used >= rules.maxTries) return undefined;
  if (prev && prev.p >= rules.topPoints) return undefined;
  if (alreadyTried(current, id, attempt.key)) return undefined;
  const better = !prev || attempt.p > prev.p || (prev.p === 0 && !prev.t && !!attempt.t);
  const best = better || !prev ? attempt : prev;
  const next: PromptRecord = { t: best.t, k: best.k, p: best.p, n: used + 1 };
  const keys = attempt.key ? [...triedKeys(prev), attempt.key] : triedKeys(prev);
  if (keys.length) next.g = keys;
  return { n: current?.n || name, a: { ...(current?.a ?? {}), [id]: next }, l: index };
}

export function playerPoints(rec: PlayerRecord | null | undefined): number {
  return Object.values(rec?.a ?? {}).reduce((s, x) => s + (Number(x?.p) || 0), 0);
}

/** Total tries so far (used to tell which copy of a record is newer). */
export const triesUsed = (rec: PlayerRecord | null | undefined) =>
  Object.values(rec?.a ?? {}).reduce((s, x) => s + (Number(x?.n) || 0), 0);

/** The newer of two copies of my record: my own just-written one, or what the network echoed back. */
export function newerRecord(shared: PlayerRecord | null, local: PlayerRecord | null): PlayerRecord | null {
  if (!local) return shared;
  if (!shared) return local;
  return triesUsed(local) > triesUsed(shared) ? local : shared;
}

/** True once every question has been tried at least once. */
export const firstPassDone = (rec: PlayerRecord | null | undefined, rules: Rules) =>
  rules.promptIds.every((id) => (rec?.a?.[id]?.n ?? 0) > 0);

/** Questions where a better answer is still possible: below top points, tries left. */
export function retryable(rec: PlayerRecord | null | undefined, rules: Rules): number[] {
  return rules.promptIds
    .map((id, i) => ({ i, r: rec?.a?.[id] }))
    .filter(({ r }) => (r?.p ?? 0) < rules.topPoints && (r?.n ?? 0) < rules.maxTries)
    .map(({ i }) => i);
}

/**
 * The question this player should answer now (index), or null when they are
 * finished. First every question in order; then, while under the pass mark,
 * the next retryable question after the last one they tried (wrapping round).
 */
export function nextPrompt(rec: PlayerRecord | null | undefined, rules: Rules): number | null {
  const unplayed = rules.promptIds.findIndex((id) => !((rec?.a?.[id]?.n ?? 0) > 0));
  if (unplayed >= 0) return unplayed;
  if (playerPoints(rec) >= rules.passPoints) return null;
  const left = retryable(rec, rules);
  if (!left.length) return null;
  const last = rec?.l ?? -1;
  return left.find((i) => i > last) ?? left[0];
}

export type Status = 'playing' | 'passed' | 'out';

/** playing = still has a question to answer; passed = at or over the pass mark; out = no tries left, under it. */
export function playerStatus(rec: PlayerRecord | null | undefined, rules: Rules): Status {
  if (nextPrompt(rec, rules) != null) return 'playing';
  return playerPoints(rec) >= rules.passPoints ? 'passed' : 'out';
}

// ---------------------------------------------------------------- the team

export interface PlayerRow {
  id: string; name: string; points: number; record: PlayerRecord | null; connected: boolean;
  status: Status;
  answered: number; // questions tried at least once
}

/** Every player of the team (and anyone who saved answers then left), best first. */
export function teamRows(shared: Record<string, unknown>, teammates: readonly NetPlayer[], rules: Rules): PlayerRow[] {
  const rows = new Map<string, PlayerRow>();
  const row = (id: string, name: string, connected: boolean, rec: PlayerRecord | null): PlayerRow => ({
    id, name, connected, record: rec,
    points: playerPoints(rec),
    status: playerStatus(rec, rules),
    answered: rules.promptIds.filter((p) => (rec?.a?.[p]?.n ?? 0) > 0).length,
  });
  for (const m of teammates) rows.set(m.id, row(m.id, m.name, m.connected, null));
  for (const [key, value] of Object.entries(shared)) {
    if (!key.startsWith('p-') || !value || typeof value !== 'object') continue;
    const id = key.slice(2);
    const rec = value as PlayerRecord;
    const known = rows.get(id);
    rows.set(id, row(id, known?.name ?? (rec.n || '?'), known?.connected ?? false, rec));
  }
  return [...rows.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
}

export const teamPoints = (rows: readonly PlayerRow[]) => rows.reduce((s, r) => s + r.points, 0);

/** Players who count for the score: anyone who answered, or is online. */
export const countedRows = (rows: readonly PlayerRow[]) => rows.filter((r) => r.record || r.connected);

/** True when every connected player has passed or has nothing left to try. */
export function everyoneDone(rows: readonly PlayerRow[]): boolean {
  const online = rows.filter((r) => r.connected);
  return online.length > 0 && online.every((r) => r.status !== 'playing');
}

/** Team score 0-100: each player's points, counted up to the pass mark, as a share of it, averaged. */
export function teamScore(rows: readonly PlayerRow[], passPoints: number): number {
  const counted = countedRows(rows);
  if (!counted.length) return 0;
  const share = counted.reduce((s, r) => s + Math.min(1, r.points / Math.max(1, passPoints)), 0) / counted.length;
  return Math.min(100, Math.round(share * 100));
}

const cut = (s: string, n = 60) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/** The result for onFinish: score, each player's points and pass status. No answers (they stay secret). */
export function finalResult(passPoints: number, rows: readonly PlayerRow[]): RoundResult {
  const counted = countedRows(rows);
  const total = teamPoints(counted);
  const passed = counted.filter((r) => r.points >= passPoints).length;
  const players = Math.max(1, counted.length);
  const lines = counted.map((r) => cut(`${r.points >= passPoints ? '✅' : '⏳'} ${r.name}: ${r.points} pts${r.points >= passPoints ? ' (passed)' : ''}`));
  return {
    score: teamScore(rows, passPoints),
    detail: cut(`${passed}/${counted.length} passed · team ${total} pts`),
    stats: { teamPoints: total, avgPoints: Math.round(total / players), players: counted.length, passed },
    awards: lines.slice(0, 6),
  };
}

// ---------------------------------------------------------------- the question timer
// Each question (and each retry of it) gets `questionMs` (30 s). When it opens,
// the phone saves { key, at } under `q-<playerId>` in the team's shared values,
// with `at` = net.roundElapsedMs() (the play clock: same on every phone, stops
// while the host has paused). A reload reads it back, so the clock keeps going
// instead of starting over.

export interface QuestionStart { key: string; at: number }

export const startKey = (playerId: string) => `q-${playerId}`;

/** Which question is open: prompt id + tries used, so every retry gets a fresh clock. */
export function questionKey(rec: PlayerRecord | null | undefined, rules: Rules, index: number): string {
  const id = rules.promptIds[index];
  return `${id}:${rec?.a?.[id]?.n ?? 0}`;
}

/** Time left on the open question. A start saved for another question does not count (full time). */
export function questionLeftMs(start: QuestionStart | null | undefined, key: string, elapsedMs: number, questionMs: number): number {
  if (!start || start.key !== key) return questionMs;
  return Math.max(0, Math.min(questionMs, questionMs - (elapsedMs - start.at)));
}

/** The try saved when a question's time runs out (or the player skips): 0 points, uses a try. */
export const NO_ANSWER: Attempt = { key: '', t: '', k: 'miss', p: 0 };
