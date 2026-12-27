// When does the real kitchen open? Pure helpers (no React, no network).
//
// The round starts with the how-to and a practice kitchen on each phone.
// Each phone writes `ready-<player id>` when its player is done (or skips).
// When every connected teammate is ready, one phone writes `open` = the round
// time the kitchen opens (now + a short countdown). Without it, the kitchen
// opens when the tutorial time runs out. Round time is net.roundElapsedMs(),
// the same on every phone and paused with the host.
import type { NetPlayer } from '../../types';

export const OPEN_KEY = 'open';

/** Shared keys may only use letters, digits, - and _. */
export const readyKey = (playerId: string) => `ready-${playerId.replace(/[^A-Za-z0-9_-]/g, '_')}`;

/** Round time (ms) the kitchen opens. Never later than the end of the tutorial. */
export function openAt(shared: Record<string, unknown>, tutorialMs: number): number {
  const v = shared[OPEN_KEY];
  return typeof v === 'number' && v >= 0 ? Math.min(v, tutorialMs) : tutorialMs;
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
 * Should this phone ask to open the kitchen early? Returns the opening time
 * to write with setOnce, or null (not everyone ready, already set, or the
 * tutorial ends sooner anyway).
 */
export function proposeOpen(team: NetPlayer[], shared: Record<string, unknown>, elapsedMs: number, tutorialMs: number, countdownMs: number): number | null {
  if (OPEN_KEY in shared) return null;
  const { ready, total } = readyCount(team, shared);
  if (total === 0 || ready < total) return null;
  const at = Math.round(elapsedMs + countdownMs);
  return at < tutorialMs ? at : null;
}
