// Marking cards, the team's history of words and the score. Pure: no React, no network.
//
// Saved per team, one small shared key per turn: `t-<turn>` =
//   { v: version (goes up on every change), c: current card number, r: { "0": "g", "1": "p", ... } }
// Card numbers count from 0 inside a turn. Word of a card = next word of the
// team's deck, so nothing about words is saved: every phone works it out.
import { makeRng } from '../../../ui/rng';
import type { RoundResult } from '../../types';
import type { TorontoContent } from '../content';
import type { MarkWindow, TeamPlan } from './turns';
import type { Word } from './words';

export type Mark = 'g' | 'p'; // got it, passed
export interface TurnRec { v: number; c: number; r?: Record<string, Mark> }
export interface Action { turn: number; card: number; kind: 'got' | 'pass' | 'undo' }

export const turnKey = (turn: number) => `t-${turn}`;
export const EMPTY_TURN: TurnRec = { v: 0, c: 0 };

/** A turn's record from shared data (Firebase may drop empty parts). */
export function readTurn(v: unknown): TurnRec {
  const t = v as Partial<TurnRec> | null;
  if (!t || typeof t !== 'object') return EMPTY_TURN;
  const r: Record<string, Mark> = {};
  for (const [k, m] of Object.entries(t.r ?? {})) if (m === 'g' || m === 'p') r[k] = m;
  return { v: Number(t.v) || 0, c: Math.max(0, Number(t.c) || 0), r };
}

/**
 * The record after an action, or undefined to ignore it. The card number must
 * match the current card, so if the judge and the tilt both fire on one card
 * only the first counts. Late actions (window closed) are ignored; in the
 * grace second only GOT IT counts.
 */
export function applyAction(current: TurnRec | null, a: Action, window: MarkWindow): TurnRec | undefined {
  if (window === 'closed' || (window === 'grace' && a.kind !== 'got')) return undefined;
  const cur = readTurn(current);
  if (a.card !== cur.c) return undefined;
  const r = { ...(cur.r ?? {}) };
  if (a.kind === 'undo') {
    if (cur.c === 0) return undefined;
    delete r[String(cur.c - 1)];
    return { v: cur.v + 1, c: cur.c - 1, r };
  }
  r[String(cur.c)] = a.kind === 'got' ? 'g' : 'p';
  return { v: cur.v + 1, c: cur.c + 1, r };
}

// ---------------------------------------------------------------- history

export interface Card { word: number; mark: Mark | null } // mark null = still showing / time ran out
export interface History {
  turns: Card[][]; // every started turn; its last card has mark null
  current: number; // word showing in the latest started turn (-1 = out of words)
}

/**
 * Replay the team's turns over its deck. Each started turn showed its marked
 * cards plus one more (the word on screen when time ran out). When the deck
 * runs out, every word not got comes back, reshuffled.
 */
export function buildHistory(deck: readonly number[], seed: string, recs: readonly TurnRec[], started: number): History {
  let queue = [...deck];
  let notGot: number[] = [];
  let cycle = 0;
  const draw = () => {
    if (!queue.length && notGot.length) {
      cycle += 1;
      queue = makeRng(`${seed}:again:${cycle}`).shuffle(notGot);
      notGot = [];
    }
    return queue.length ? queue.shift()! : -1;
  };
  const turns: Card[][] = [];
  let current = -1;
  for (let k = 0; k < started; k++) {
    const rec = recs[k] ?? EMPTY_TURN;
    const cards: Card[] = [];
    for (let i = 0; i < rec.c; i++) {
      const word = draw();
      const mark = rec.r?.[String(i)] ?? 'p';
      if (word >= 0) { cards.push({ word, mark }); if (mark !== 'g') notGot.push(word); }
    }
    current = draw();
    if (current >= 0) {
      cards.push({ word: current, mark: null });
      if (k < started - 1) notGot.push(current); // seen but never marked: comes back later too
    }
    turns.push(cards);
  }
  return { turns, current };
}

export const turnPoints = (cards: readonly Card[]) => cards.filter((x) => x.mark === 'g').length;
export const turnPasses = (cards: readonly Card[]) => cards.filter((x) => x.mark === 'p').length;

// ---------------------------------------------------------------- score

export interface TeamScore { points: number; turns: number; avg: number; score: number }

/** Average points per turn -> 0-100, so team size never matters. */
export function scoreFor(c: Pick<TorontoContent, 'targetPerTurn'>, points: number, turns: number): TeamScore {
  const t = Math.max(1, turns);
  const avg = points / t;
  return { points, turns: t, avg: Math.round(avg * 10) / 10, score: Math.min(100, Math.round((avg / c.targetPerTurn) * 100)) };
}

/** The result every phone reports at the end (only the reporter's counts). */
export function finalResult(c: Pick<TorontoContent, 'targetPerTurn' | 'text'>, h: History, plan: TeamPlan, words: readonly Word[], turnsPlayed: number): RoundResult {
  const played = h.turns.slice(0, Math.max(1, turnsPlayed));
  const per = played.map(turnPoints);
  const points = per.reduce((a, b) => a + b, 0);
  const s = scoreFor(c, points, played.length);
  const awards: string[] = [];

  const best = per.reduce((bi, p, i) => (p > per[bi] ? i : bi), 0);
  if (per[best] > 0) awards.push(`${c.text.bestTurn} ${plan.names[best] ?? '?'} ${per[best]}`);

  const passCount = new Map<number, number>();
  for (const cards of played) for (const x of cards) if (x.mark === 'p') passCount.set(x.word, (passCount.get(x.word) ?? 0) + 1);
  let worst = -1, worstN = 0;
  for (const [w, n] of passCount) if (n > worstN) { worst = w; worstN = n; }
  if (worst >= 0) awards.push(`${c.text.mostPassed} ${words[worst]?.text ?? '?'}${worstN > 1 ? ` (×${worstN})` : ''}`);

  const passesBy = new Map<string, number>();
  played.forEach((cards, k) => { const n = plan.names[k] ?? '?'; passesBy.set(n, (passesBy.get(n) ?? 0) + turnPasses(cards)); });
  const byPasses = [...passesBy].sort((a, b) => b[1] - a[1]);
  const [shy, shyN] = byPasses[0] ?? ['', 0];
  if (shyN > 0 && shyN > (byPasses[1]?.[1] ?? 0) && passesBy.size > 1) awards.push(`${c.text.mostPasses} ${shy} ${shyN}`); // only a clear winner

  return {
    score: s.score,
    detail: `${points} ${c.text.pts} · ${s.avg} ${c.text.perTurn} · ${s.turns} ${c.text.turns}`,
    stats: { points, turns: s.turns, avg: s.avg, bestTurn: per[best] ?? 0 },
    awards: awards.map((a) => a.slice(0, 60)),
  };
}
