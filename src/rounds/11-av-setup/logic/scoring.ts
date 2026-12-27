// Score, host note, stats and awards. Pure.
import { REQ_IDS, type AvContent } from '../content';
import type { RoundResult } from '../../types';
import { kazooMs, reqs } from './pc';
import type { PC } from './types';

export const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Untimed round (no timer, the normal game): finished = 100.
 * Timed round: finished = 60 + up to 40 for speed.
 * Not finished (the host ended it): 8 per true box.
 */
export function scoreOf(c: AvContent, s: PC, playMs: number, untimed = false): number {
  if (s.fin >= 0 && untimed) return c.scoreFinished + c.scoreSpeedMax;
  if (s.fin >= 0) {
    const span = Math.max(1, playMs - c.fastFinishMs);
    const frac = Math.min(1, Math.max(0, (playMs - s.fin) / span));
    return c.scoreFinished + Math.round(c.scoreSpeedMax * frac);
  }
  return c.scorePerReq * Object.values(reqs(s)).filter(Boolean).length;
}

/**
 * "✅✅✅⬜✅⬜ 1:42" for the host screen (boxes and time, never how).
 * timeLeftMs = null (untimed round): the time so far instead of the time left.
 */
export function hostNote(s: PC, timeLeftMs: number | null, playedMs = 0): string {
  const r = reqs(s);
  const boxes = REQ_IDS.map((id) => (s.fin >= 0 || r[id] ? '✅' : '⬜')).join('');
  if (s.fin >= 0) return `${boxes} done in ${mmss(s.fin)}`;
  return timeLeftMs === null ? `${boxes} · ${mmss(playedMs)} in` : `${boxes} ${mmss(timeLeftMs)}`;
}

export function progressPercent(s: PC): number {
  if (s.fin >= 0) return 100;
  return Math.round((Object.values(reqs(s)).filter(Boolean).length / 6) * 95);
}

/** The result every phone reports (only the reporter's counts). */
export function finalResult(c: AvContent, s: PC, o: { playMs: number; now: number; names: Record<string, string>; untimed?: boolean }): RoundResult {
  const done = s.fin >= 0;
  const count = done ? 6 : Object.values(reqs(s)).filter(Boolean).length;
  const kazooSec = Math.round(kazooMs(s, done ? s.fin : o.now) / 1000);
  const finishSec = done ? Math.round(s.fin / 1000) : 0;
  const awards: string[] = [];
  if (done) awards.push(`⚡ AV done in ${mmss(s.fin)}`);
  if (kazooSec > 0) awards.push(`🎺 Kazoo lasted ${kazooSec} s`);
  if (s.baitCount > 0) awards.push(`🪤 Fell for Youth Group${s.baitCount > 1 ? ` ×${s.baitCount}` : ''}`);
  const tappers = Object.entries(s.taps).sort((a, b) => b[1] - a[1]);
  if (tappers.length > 1 && tappers[0][1] > 0) awards.push(`👆 Most taps: ${(o.names[tappers[0][0]] ?? 'someone').slice(0, 24)} (${tappers[0][1]})`);
  if (s.muteCount > 0) awards.push(`🔇 Muted ${s.muteCount} ${s.muteCount === 1 ? 'person' : 'people'}`);
  if (s.relightCount > 0) awards.push(`📹 Cameras came back ${s.relightCount}×`);
  return {
    score: scoreOf(c, s, o.playMs, o.untimed),
    detail: done ? `AV done in ${mmss(s.fin)}` : `${count}/6 ready`,
    stats: { done: done ? 1 : 0, finishSec, reqs: count, kazooSec, bait: s.baitCount, muted: s.muteCount },
    awards: awards.slice(0, 6).map((a) => a.slice(0, 60)),
  };
}
