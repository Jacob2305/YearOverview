import type { TangYuanContent } from '../content';

/**
 * Split the round into the tutorial (how-to + practice) and kitchen time.
 * Shorter rounds (dev timer factors) shrink both.
 */
export function splitTime(c: TangYuanContent, durationMs: number) {
  const planned = c.tutorialMs + c.kitchenMs;
  if (durationMs >= planned) return { tutorialMs: c.tutorialMs, kitchenMs: durationMs - c.tutorialMs, countdownMs: c.startCountdownMs };
  const f = durationMs / planned;
  const tutorialMs = Math.round(c.tutorialMs * f);
  return { tutorialMs, kitchenMs: Math.max(1000, durationMs - tutorialMs), countdownMs: Math.round(c.startCountdownMs * f) };
}
