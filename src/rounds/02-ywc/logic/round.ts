// The round around the two sections: each player's saved progress, their
// score, and the team's result. Pure functions, no React.
//
// Each player saves one small record under `y-<playerId>` in the team's
// shared values (updateShared), so a reload carries on where they were.
import type { NetPlayer, RoundResult } from '../../types';
import type { Team, YwcContent } from '../content';
import type { CouchState } from './couch';

/** How section 1 was answered: not yet, alone, after the hint, or with "Show answer". */
export type ThemeHelp = -1 | 0 | 1 | 2;

export interface PlayerRecord {
  n: string; // player's name (for lists when they go offline)
  v: number; // goes up on every save, so the newest copy wins
  s1: ThemeHelp;
  t?: Team; // the team's colour on the couch (picked by the leader, same for the whole team)
  seats?: number[]; // CouchState.seats
  names?: number[]; // CouchState.names
  turns: number;
  min: number; // fewest possible turns from the start (for the score)
  cc: number; // couch seats their team holds now
  done: 0 | 1;
  won: 0 | 1;
}

export const recordKey = (playerId: string) => `y-${playerId}`;

/** Shared key of the team's couch colour (written once, by the leader's phone). */
export const colourKey = 'colour';

/** The seed of a team's circle: the same people, seats and secret names for everyone on the team. */
export const circleSeed = (roundSeed: string, teamId: string) => `${roundSeed}:${teamId}`;

/** The colour the leader picked, or null if not yet. */
export const teamColour = (shared: Record<string, unknown>): Team | null =>
  shared[colourKey] === 'r' || shared[colourKey] === 'b' ? (shared[colourKey] as Team) : null;

export const newRecord = (name: string): PlayerRecord => ({ n: name, v: 0, s1: -1, turns: 0, min: 0, cc: 0, done: 0, won: 0 });

/** A changed copy with a higher version. Never leaves undefined values (Firebase refuses them). */
export function saveRecord(rec: PlayerRecord | null, name: string, change: Partial<PlayerRecord>): PlayerRecord {
  const base = rec ?? newRecord(name);
  const next = { ...base, ...change, v: base.v + 1 } as PlayerRecord;
  for (const k of Object.keys(next) as (keyof PlayerRecord)[]) if (next[k] === undefined) delete next[k];
  return next;
}

/** The newer of the shared copy and the one this phone just wrote. */
export function newerRecord(a: PlayerRecord | null, b: PlayerRecord | null): PlayerRecord | null {
  if (!a) return b;
  if (!b) return a;
  return b.v > a.v ? b : a;
}

export function couchOf(rec: PlayerRecord | null | undefined): CouchState | null {
  return rec?.seats && rec.names ? { seats: [...rec.seats], names: [...rec.names] } : null;
}

export type Status = 'theme' | 'team' | 'couch' | 'done';

export function statusOf(rec: PlayerRecord | null | undefined): Status {
  if (!rec || rec.s1 < 0) return 'theme';
  if (rec.done) return 'done';
  if (!rec.t || !rec.seats) return 'team';
  return 'couch';
}

type Scoring = YwcContent['scoring'];

export function themePoints(help: ThemeHelp, s: Scoring): number {
  return help === 0 ? s.themePoints : help === 1 ? s.themeWithHintPoints : help === 2 ? s.themeShownPoints : 0;
}

export function couchPoints(rec: PlayerRecord, s: Scoring): number {
  if (!rec.won) return Math.min(s.couchPoints, rec.cc * s.unfinishedPerCouchSeat);
  const extra = rec.turns - rec.min;
  if (extra <= s.freeTurns) return s.couchPoints;
  return Math.max(s.couchFloorPoints, s.couchPoints - (extra - s.freeTurns) * s.pointsPerExtraTurn);
}

/** One player's score, 0-100. */
export function playerScore(rec: PlayerRecord | null | undefined, c: YwcContent): number {
  if (!rec) return 0;
  return Math.max(0, Math.min(100, themePoints(rec.s1, c.scoring) + couchPoints(rec, c.scoring)));
}

export interface PlayerRow { id: string; name: string; connected: boolean; record: PlayerRecord | null; status: Status; score: number }

/** Every teammate (and anyone who saved a record and left), with their status and score. */
export function teamRows(shared: Record<string, unknown>, teammates: readonly NetPlayer[], c: YwcContent): PlayerRow[] {
  const rows = new Map<string, PlayerRow>();
  const row = (id: string, name: string, connected: boolean, rec: PlayerRecord | null): PlayerRow =>
    ({ id, name, connected, record: rec, status: statusOf(rec), score: playerScore(rec, c) });
  for (const m of teammates) rows.set(m.id, row(m.id, m.name, m.connected, null));
  for (const [key, value] of Object.entries(shared)) {
    if (!key.startsWith('y-') || !value) continue;
    const id = key.slice(2);
    const known = rows.get(id);
    const rec = value as PlayerRecord;
    rows.set(id, row(id, known?.name ?? rec.n ?? '?', known?.connected ?? false, rec));
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Players who count for the score: anyone who played, or is online. */
export const countedRows = (rows: readonly PlayerRow[]) => rows.filter((r) => r.record || r.connected);

/** True when every connected teammate has finished both sections. */
export function everyoneDone(rows: readonly PlayerRow[]): boolean {
  const online = rows.filter((r) => r.connected);
  return online.length > 0 && online.every((r) => r.status === 'done');
}

export function teamScore(rows: readonly PlayerRow[]): number {
  const counted = countedRows(rows);
  if (!counted.length) return 0;
  return Math.round(counted.reduce((s, r) => s + r.score, 0) / counted.length);
}

const cut = (s: string, n = 60) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/** The result for onFinish: team score, who finished, and the fewest turns of a winner. */
export function finalResult(rows: readonly PlayerRow[]): RoundResult {
  const counted = countedRows(rows);
  const done = counted.filter((r) => r.status === 'done').length;
  const winners = counted.filter((r) => r.record?.won);
  const turns = winners.map((r) => r.record!.turns);
  const best = turns.length ? Math.min(...turns) : 0;
  const lines = counted.map((r) => {
    const rec = r.record;
    const how = rec?.won ? `${rec.turns} turns` : rec?.done ? 'stuck' : 'unfinished';
    return cut(`${rec?.won ? '🛋️' : '⏳'} ${r.name}: ${r.score} (${how})`);
  });
  return {
    score: teamScore(rows),
    detail: cut(`${done}/${counted.length} done${best ? ` · fewest turns ${best}` : ''}`),
    stats: { players: counted.length, done, won: winners.length, bestTurns: best, bestMin: winners.length ? Math.min(...winners.map((r) => r.record!.min)) : 0 },
    awards: lines.slice(0, 6),
  };
}
