// Points, the 0-100 round score and the fun awards.
import type { VolunteerDayContent } from '../content';
import { bySize } from './garden';
import { TALLY, type Plot, type TallyName, type TreeView } from './types';

type C = VolunteerDayContent;

export interface GardenStats {
  points: number;
  fruit: number; // fruits picked
  finished: number; // fully picked trees
  lost: number; // trees that died
  growing: number; // trees growing or fruiting right now
  allDone: boolean; // every plot is a finished tree
  doneAt: number; // when the last tree was finished (if allDone)
}

/**
 * 1 point per fruit, a bonus per fully picked tree, and if every plot is a
 * finished tree: a big bonus plus 1 point per few seconds left.
 */
export function gardenStats(c: C, gardenMs: number, plots: Plot[], views: TreeView[]): GardenStats {
  let fruit = 0, finished = 0, lost = 0, growing = 0, doneAt = 0;
  views.forEach((v, i) => {
    fruit += plots[i].fruit;
    lost += v.lost;
    if (v.status === 'finished') { finished++; doneAt = Math.max(doneAt, plots[i].done); }
    if (v.status === 'growing' || v.status === 'fruiting') growing++;
  });
  const allDone = views.length > 0 && finished === views.length;
  let points = fruit + finished * c.finishBonus;
  if (allDone) points += c.allDoneBonus + Math.floor(Math.max(0, gardenMs - doneAt) / 1000 / c.secondsPerBonusPoint);
  return { points, fruit, finished, lost, growing, allDone, doneAt: allDone ? doneAt : -1 };
}

/** The 0-100 score: points compared with the target for this team size. */
export function roundScore(c: C, points: number, players: number): number {
  const target = bySize(c.targets, players);
  return Math.max(0, Math.min(100, Math.round((points / Math.max(1, target)) * 100)));
}

/** Totals per player over every plot. */
export function tallies(plots: Plot[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const p of plots) {
    for (const [id, t] of Object.entries(p.tally)) {
      const sum = out.get(id) ?? TALLY.map(() => 0);
      t.forEach((n, k) => { if (k < sum.length) sum[k] += n; });
      out.set(id, sum);
    }
  }
  return out;
}

const AWARD_ORDER: (Exclude<TallyName, 'met' | 'react'> | 'fast')[] = ['fruit', 'water', 'swat', 'weed', 'spray', 'plant', 'fast'];

/** Up to 6 lines like "💧 Most watering: Ava (12)". Players are given in team order (ties go to the first). */
export function awards(c: C, plots: Plot[], players: { id: string; name: string }[], max = 6): string[] {
  const totals = tallies(plots);
  const lines: string[] = [];
  const name = (id: string) => {
    const n = players.find((p) => p.id === id)?.name ?? '';
    return n.length > 20 ? n.slice(0, 19) + '…' : n;
  };
  const known = players.filter((p) => totals.has(p.id));
  for (const award of AWARD_ORDER) {
    if (lines.length >= max) break;
    let best: { id: string; value: number } | null = null;
    for (const p of known) {
      const t = totals.get(p.id)!;
      if (award === 'fast') {
        const met = t[TALLY.indexOf('met')];
        if (met < 3) continue;
        const avg = t[TALLY.indexOf('react')] / met; // lower is better
        if (!best || avg < best.value) best = { id: p.id, value: avg };
      } else {
        const value = t[TALLY.indexOf(award)];
        if (value > 0 && (!best || value > best.value)) best = { id: p.id, value };
      }
    }
    if (!best || !name(best.id)) continue;
    const label = c.text.awards[award];
    const amount = award === 'fast' ? `${(best.value / 1000).toFixed(1)}s` : String(best.value);
    lines.push(`${label}: ${name(best.id)} (${amount})`.slice(0, 60));
  }
  return lines;
}
