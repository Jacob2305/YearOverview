// Each player's saved progress, who is done, and the scores. Pure, no React,
// no network.
//
// Each player writes only their own key `p-<playerId>` in the team's shared
// values (small, Firebase-safe: strings, numbers, booleans), so a reload
// resumes: question solved? hint used? frames bowled? best frame?
import type { NetPlayer, RoundResult } from '../../types';
import type { NewFacesContent } from '../content';
import { betterFrame, type FrameKind, type FrameResult } from './bowling';

export interface PlayerRecord {
  n: string;        // name
  v: number;        // version, +1 on every change (tells which copy is newer)
  h?: boolean;      // looked at the hint
  s?: boolean;      // answered the question (Part 1 done)
  g?: boolean;      // gave up on the question ("Tell me!")
  f?: number;       // frames bowled
  k?: FrameKind;    // best frame's kind
  p?: number;       // best frame's pins
}

export type Rules = Pick<NewFacesContent, 'maxFrames' | 'points'>;

export const recordKey = (playerId: string) => `p-${playerId}`;

const base = (cur: PlayerRecord | null, name: string): PlayerRecord => cur ?? { n: name, v: 0 };

/** Looked at the hint (undefined = no change). */
export function withHint(cur: PlayerRecord | null, name: string): PlayerRecord | undefined {
  const r = base(cur, name);
  if (r.h || r.s) return undefined;
  return { ...r, h: true, v: r.v + 1 };
}

/** Answered the question (or gave up). */
export function withAnswer(cur: PlayerRecord | null, name: string, gaveUp: boolean): PlayerRecord | undefined {
  const r = base(cur, name);
  if (r.s) return undefined;
  const next: PlayerRecord = { ...r, s: true, v: r.v + 1 };
  if (gaveUp) next.g = true;
  return next;
}

/** A finished frame (undefined if out of frames or already cleared). */
export function withFrame(cur: PlayerRecord | null, name: string, rules: Rules, frame: FrameResult): PlayerRecord | undefined {
  const r = base(cur, name);
  if (!r.s || isDone(r, rules)) return undefined;
  const best = betterFrame(bestFrame(r), frame)!;
  return { ...r, f: (r.f ?? 0) + 1, k: best.kind, p: best.pins, v: r.v + 1 };
}

export function bestFrame(r: PlayerRecord | null | undefined): FrameResult | null {
  return r?.k ? { kind: r.k, pins: r.p ?? 0 } : null;
}

/** The newer of my own just-written copy and what the network echoed back. */
export function newerRecord(shared: PlayerRecord | null, local: PlayerRecord | null): PlayerRecord | null {
  if (!local) return shared;
  if (!shared) return local;
  return (local.v ?? 0) > (shared.v ?? 0) ? local : shared;
}

export type Stage = 'question' | 'bowling' | 'done';

/** Done = question answered and a spare/strike, or out of frames. */
export function isDone(r: PlayerRecord | null | undefined, rules: Rules): boolean {
  if (!r?.s) return false;
  return r.k === 'strike' || r.k === 'spare' || (r.f ?? 0) >= rules.maxFrames;
}

export function stageOf(r: PlayerRecord | null | undefined, rules: Rules): Stage {
  if (!r?.s) return 'question';
  return isDone(r, rules) ? 'done' : 'bowling';
}

/** One player's points, 0-100. */
export function playerPoints(r: PlayerRecord | null | undefined, rules: Rules): number {
  if (!r) return 0;
  const pt = rules.points;
  let total = 0;
  if (r.s) total += r.g ? pt.answerGivenUp : r.h ? pt.answerWithHint : pt.answer;
  if (r.k === 'strike') total += pt.strike;
  else if (r.k === 'spare') total += pt.spare;
  else if (r.k === 'open') total += pt.openPerPin * (r.p ?? 0);
  return Math.max(0, Math.min(100, total));
}

// ---------------------------------------------------------------- the team

export interface PlayerRow {
  id: string; name: string; connected: boolean; record: PlayerRecord | null;
  stage: Stage; points: number;
}

/** Every teammate (and anyone who saved progress then left), best first. */
export function teamRows(shared: Record<string, unknown>, teammates: readonly NetPlayer[], rules: Rules): PlayerRow[] {
  const rows = new Map<string, PlayerRow>();
  const row = (id: string, name: string, connected: boolean, rec: PlayerRecord | null): PlayerRow =>
    ({ id, name, connected, record: rec, stage: stageOf(rec, rules), points: playerPoints(rec, rules) });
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

/** Players who count: anyone with progress, or online. */
export const countedRows = (rows: readonly PlayerRow[]) => rows.filter((r) => r.record || r.connected);

/** True when every online teammate is done. */
export function everyoneDone(rows: readonly PlayerRow[]): boolean {
  const online = rows.filter((r) => r.connected);
  return online.length > 0 && online.every((r) => r.stage === 'done');
}

/** Team score 0-100 = the average of the players' points. */
export function teamScore(rows: readonly PlayerRow[]): number {
  const counted = countedRows(rows);
  if (!counted.length) return 0;
  return Math.round(counted.reduce((s, r) => s + r.points, 0) / counted.length);
}

const cut = (s: string, n = 60) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/** The result for onFinish. */
export function finalResult(rows: readonly PlayerRow[], c: Pick<NewFacesContent, 'text'>): RoundResult {
  const counted = countedRows(rows);
  const strikes = counted.filter((r) => r.record?.k === 'strike');
  const spares = counted.filter((r) => r.record?.k === 'spare');
  const done = counted.filter((r) => r.stage === 'done').length;
  const hints = counted.filter((r) => r.record?.h).length;
  const awards = [
    ...strikes.map((r) => `${c.text.awardStrike} ${r.name}`),
    ...spares.map((r) => `${c.text.awardSpare}: ${r.name}`),
  ].map((s) => cut(s)).slice(0, 6);
  const parts = [strikes.length && `${strikes.length} strike${strikes.length > 1 ? 's' : ''}`, spares.length && `${spares.length} spare${spares.length > 1 ? 's' : ''}`].filter(Boolean);
  return {
    score: teamScore(rows),
    detail: cut(`${done}/${counted.length} done${parts.length ? ' · ' + parts.join(', ') : ''}`),
    stats: { strikes: strikes.length, spares: spares.length, players: counted.length, done, hints },
    awards,
  };
}
