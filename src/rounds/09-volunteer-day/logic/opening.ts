// When does the real garden open? Pure helpers (no React, no network).
//
// The round starts with a one-tree practice on each phone (no time limit).
// Each phone writes `ready-<player id>` when its player taps "I'm ready" (or
// skips). When every connected teammate is ready, one phone writes `open` =
// the round time the garden opens (now + a short countdown). If nobody ever
// gets ready, the garden opens by itself at `practiceMs` (just before the
// round's hidden safety cap, so the whole garden still fits).
// Round time is net.roundElapsedMs(): the same on every phone, paused with the host.
import type { NetPlayer } from '../../types';
import type { VolunteerDayContent } from '../content';

export const OPEN_KEY = 'open';

/** Shared keys may only use letters, digits, - and _. */
export const readyKey = (playerId: string) => `ready-${playerId.replace(/[^A-Za-z0-9_-]/g, '_')}`;

/**
 * Split the round: the garden gets its full length (squeezed only when the
 * round is short, e.g. dev timer speeds), and the practice may last until
 * `practiceMs` (garden + a few spare seconds before the end of the round).
 */
export function splitTime(c: VolunteerDayContent, durationMs: number) {
  const gardenMs = Math.max(1000, Math.min(c.gardenMs, Math.round(durationMs * 0.75)));
  const practiceMs = Math.max(0, durationMs - gardenMs - c.spareMs);
  return { practiceMs, gardenMs };
}

/** Round time (ms) the garden opens. Never later than the end of the practice time. */
export function openAt(shared: Record<string, unknown>, practiceMs: number): number {
  const v = shared[OPEN_KEY];
  return typeof v === 'number' && v >= 0 ? Math.min(v, practiceMs) : practiceMs;
}

export function isReady(shared: Record<string, unknown>, playerId: string): boolean {
  return !!shared[readyKey(playerId)];
}

/** How many of the connected teammates are ready (for "2 of 4 ready"). */
export function readyCount(team: NetPlayer[], shared: Record<string, unknown>): { ready: number; total: number } {
  const online = team.filter((p) => p.connected);
  return { ready: online.filter((p) => isReady(shared, p.id)).length, total: online.length };
}

/**
 * Should this phone ask to open the garden? Returns the opening time to
 * write with setOnce, or null (not everyone ready, already set, or the
 * practice time ends sooner anyway).
 */
export function proposeOpen(team: NetPlayer[], shared: Record<string, unknown>, elapsedMs: number, practiceMs: number, countdownMs: number): number | null {
  if (OPEN_KEY in shared) return null;
  const { ready, total } = readyCount(team, shared);
  if (total === 0 || ready < total) return null;
  const at = Math.round(elapsedMs + countdownMs);
  return at < practiceMs ? at : null;
}
