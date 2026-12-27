// Combines game.config (order, timings, stops) with the round registry.
// Knows nothing about any specific round.
import { gameConfig, type RoundSlot } from '../config/game.config';
import { roundRegistry } from '../rounds/registry';
import type { RoundDefinition } from '../rounds/types';

export interface PlannedRound {
  index: number; // position in the playable list
  slot: RoundSlot;
  def: RoundDefinition;
  playMs: number;
  untimed: boolean; // slot.timer === false: no countdown, playMs is only a hidden safety cap
}

export function getPlan(timerFactor = 1): PlannedRound[] {
  const d = gameConfig.defaults;
  return gameConfig.rounds
    .filter((slot) => slot.enabled && roundRegistry[slot.id])
    .map((slot, index) => {
      const untimed = slot.timer === false;
      return {
        index,
        slot,
        def: roundRegistry[slot.id],
        untimed,
        playMs: Math.round((untimed ? d.untimedCapMs : slot.playMs ?? d.playMs) * timerFactor),
      };
    });
}

/**
 * Length of a round's playing phase for these team sizes. Rounds with
 * `playMsFor` (e.g. one turn per player) work it out themselves; the others
 * use the fixed playMs from game.config.ts. `timerFactor` speeds up dev timers.
 */
export function roundPlayMs(r: PlannedRound, teamSizes: number[], timerFactor = 1): number {
  if (r.untimed) return r.playMs; // no timer: only the hidden safety cap
  const ms = r.def.playMsFor?.(teamSizes.length ? teamSizes : [1], r.def.content);
  return ms && Number.isFinite(ms) && ms > 0 ? Math.round(ms * timerFactor) : r.playMs;
}

/** Problems with the config, as readable sentences. Empty = all good. */
export function checkConfig(): string[] {
  const problems: string[] = [];
  for (const slot of gameConfig.rounds) {
    if (slot.enabled && !roundRegistry[slot.id]) {
      problems.push(`Round "${slot.id}" is enabled in game.config.ts but not in rounds/registry.ts (it will be skipped).`);
    }
  }
  if (getPlan().length === 0) problems.push('No rounds are enabled in game.config.ts.');
  return problems;
}
