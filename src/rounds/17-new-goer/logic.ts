// Pure logic for the New Goer stop (no React, easy to test):
// answer matching, each player's saved record, who is done, the result.
//
// Each player writes only their own key `p-<playerId>` in the team's shared
// values, so a reload resumes where they were.
import type { NetPlayer, RoundResult } from '../types';
import type { NewGoerContent } from './content';

// ---- answer matching ----

/** Lowercase, letters only: " Phil. " -> "phil". */
export function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
}

/** Number of single-letter edits (add, remove, change) between two words. */
export function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export type Verdict = 'right' | 'wrong' | 'empty';

/** Judge a guess: exact match of any accepted answer, or 1 typo off for the `typoOk` ones. */
export function judge(guess: string, c: Pick<NewGoerContent, 'accept' | 'typoOk'>): Verdict {
  const g = normalize(guess);
  if (!g) return 'empty';
  const exact = c.accept.some((a) => normalize(a) === g);
  const typo = c.typoOk.some((a) => editDistance(g, normalize(a)) <= 1);
  return exact || typo ? 'right' : 'wrong';
}

// ---- each player's record ----

export type Miss = 'yes' | 'no';

export interface PlayerRecord {
  n: string;    // name
  v: number;    // version, +1 on every change (tells which copy is newer)
  w?: number;   // wrong tries so far
  s?: boolean;  // answered the question (or was told)
  t?: boolean;  // tapped "Tell me!"
  m?: Miss;     // "Do you miss him?"
  d?: boolean;  // tapped Done
}

/** Shared keys may only hold letters, digits, - and _. */
export const recordKey = (playerId: string) => `p-${playerId.replace(/[^A-Za-z0-9_-]/g, '_')}`;

const base = (cur: PlayerRecord | null, name: string): PlayerRecord => cur ?? { n: name, v: 0 };

/** One more wrong try (undefined = no change). */
export function withWrong(cur: PlayerRecord | null, name: string): PlayerRecord | undefined {
  const r = base(cur, name);
  if (r.s) return undefined;
  return { ...r, w: (r.w ?? 0) + 1, v: r.v + 1 };
}

/** Answered right, or tapped "Tell me!" (`told`). */
export function withAnswer(cur: PlayerRecord | null, name: string, told: boolean): PlayerRecord | undefined {
  const r = base(cur, name);
  if (r.s) return undefined;
  const next: PlayerRecord = { ...r, s: true, v: r.v + 1 };
  if (told) next.t = true;
  return next;
}

/** Yes / No to "Do you miss him?" (only once, after the question). */
export function withMiss(cur: PlayerRecord | null, name: string, miss: Miss): PlayerRecord | undefined {
  const r = base(cur, name);
  if (!r.s || r.m) return undefined;
  return { ...r, m: miss, v: r.v + 1 };
}

/** Tapped Done (only after answering Yes/No). */
export function withDone(cur: PlayerRecord | null, name: string): PlayerRecord | undefined {
  const r = base(cur, name);
  if (!r.m || r.d) return undefined;
  return { ...r, d: true, v: r.v + 1 };
}

/** The newer of my own just-written copy and what the network echoed back. */
export function newerRecord(shared: PlayerRecord | null, local: PlayerRecord | null): PlayerRecord | null {
  if (!local) return shared;
  if (!shared) return local;
  return (local.v ?? 0) > (shared.v ?? 0) ? local : shared;
}

/** Read a record from the shared values (ignores anything that is not one). */
export function readRecord(value: unknown): PlayerRecord | null {
  if (!value || typeof value !== 'object') return null;
  const r = value as PlayerRecord;
  return typeof r.v === 'number' ? r : null;
}

export type Stage = 'question' | 'miss' | 'reveal' | 'done';

/** Which screen a player is on, from their record (so a reload resumes). */
export function stageOf(r: PlayerRecord | null): Stage {
  if (!r?.s) return 'question';
  if (!r.m) return 'miss';
  if (!r.d) return 'reveal';
  return 'done';
}

// ---- the team ----

export interface PlayerRow { id: string; name: string; connected: boolean; stage: Stage }

/** Online teammates, plus offline ones who already have a record (offline without one don't count). */
export function teamRows(shared: Record<string, unknown>, teammates: readonly NetPlayer[]): PlayerRow[] {
  return teammates
    .map((m) => ({ m, rec: readRecord(shared[recordKey(m.id)]) }))
    .filter(({ m, rec }) => m.connected || rec)
    .map(({ m, rec }) => ({ id: m.id, name: m.name, connected: m.connected, stage: stageOf(rec) }));
}

/** Every online teammate tapped Done (and at least one is online). */
export function everyoneDone(rows: PlayerRow[]): boolean {
  const online = rows.filter((r) => r.connected);
  return online.length > 0 && online.every((r) => r.stage === 'done');
}

export function doneCount(rows: PlayerRow[]): number {
  return rows.filter((r) => r.stage === 'done').length;
}

/** No points, ever: score 0, detail "3/4 answered". */
export function finalResult(rows: PlayerRow[], c: Pick<NewGoerContent, 'text'>): RoundResult {
  const answered = rows.filter((r) => r.stage !== 'question').length;
  return { score: 0, detail: `${answered}/${rows.length} ${c.text.answered}`, stats: { answered, done: doneCount(rows) } };
}
