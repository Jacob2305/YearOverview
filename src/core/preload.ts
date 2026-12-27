// Download a round's code ahead of time (rounds use ui/lazy.ts).
// Knows nothing about any specific round.
import type { RoundDefinition } from '../rounds/types';

/** Resolves when the round's Game is downloaded. */
export function preloadRound(def: RoundDefinition): Promise<void> {
  const game = def.Game as { preload?: () => Promise<unknown> };
  return game.preload ? game.preload().then(() => undefined) : Promise.resolve();
}
