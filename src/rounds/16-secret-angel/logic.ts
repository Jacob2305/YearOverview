// Pure logic for the Secret Angel stop (no React, easy to test).
import type { NetPlayer, RoundResult } from '../types';
import type { SecretAngelContent } from './content';

/** Lowercase, letters only: " Unc. " -> "unc". */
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
export function judge(guess: string, c: Pick<SecretAngelContent, 'accept' | 'typoOk'>): Verdict {
  const g = normalize(guess);
  if (!g) return 'empty';
  const exact = c.accept.some((a) => normalize(a) === g);
  const typo = c.typoOk.some((a) => editDistance(g, normalize(a)) <= 1);
  return exact || typo ? 'right' : 'wrong';
}

// ---- shared values of the team (setOnce keys) ----
/** Set once the host is named: value = who named it. */
export const namedKey = 'named';
/** Set once a player tapped "Complete overview". */
export const doneKey = (playerId: string) => `d-${playerId}`;

/** `shown` = the leader skipped the question: the answer is shown, no points. */
export interface Named { by: string; shown?: boolean }

export interface TeamStatus {
  named: Named | null; // who named the host, or null
  online: NetPlayer[];
  doneIds: string[]; // online players who tapped Complete overview
  allDone: boolean; // every online teammate tapped it
}

export function teamStatus(shared: Record<string, unknown>, teammates: readonly NetPlayer[]): TeamStatus {
  const v = shared[namedKey];
  const named = v ? { by: typeof v === 'object' && typeof (v as Named).by === 'string' ? (v as Named).by : '', ...((v as Named).shown === true ? { shown: true } : {}) } : null;
  const online = teammates.filter((m) => m.connected);
  const doneIds = online.filter((m) => shared[doneKey(m.id)]).map((m) => m.id);
  return { named, online, doneIds, allDone: online.length > 0 && doneIds.length === online.length };
}

/** The round is over for the team: host named and every online teammate tapped the button. */
export function isFinished(s: TeamStatus): boolean {
  return !!s.named && s.allDone;
}

/** Score 0-100: the points for naming the host, or 0. */
export function scoreFor(s: TeamStatus, points: number): number {
  return s.named && !s.named.shown ? Math.max(0, Math.min(100, Math.round(points))) : 0;
}

/** Host-card line: "Thinking…", then "Named!", then "Finishing 1/3". */
export function progressNote(s: TeamStatus, c: Pick<SecretAngelContent, 'text'>): string {
  if (!s.named) return c.text.noteNotYet;
  if (!s.doneIds.length) return c.text.noteNamed;
  return `${c.text.noteFinishing} ${s.doneIds.length}/${s.online.length}`;
}

export function resultFor(s: TeamStatus, c: Pick<SecretAngelContent, 'points' | 'text'>): RoundResult {
  return {
    score: scoreFor(s, c.points),
    detail: s.named && !s.named.shown ? c.text.detailNamed : c.text.detailNotNamed,
    stats: { named: s.named && !s.named.shown ? 1 : 0 },
  };
}
