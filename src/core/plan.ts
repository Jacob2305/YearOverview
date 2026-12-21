// Combines game.config (order, timings, letters) with the round registry.
// Knows nothing about any specific round.
import { gameConfig, type RoundSlot } from '../config/game.config';
import { roundRegistry } from '../rounds/registry';
import type { RoundDefinition } from '../rounds/types';

export interface PlannedRound {
  index: number; // position in the playable list
  slot: RoundSlot;
  def: RoundDefinition;
  introMs: number;
  playMs: number;
  resultsMs: number;
}

export function getPlan(timerFactor = 1): PlannedRound[] {
  const d = gameConfig.defaults;
  return gameConfig.rounds
    .filter((slot) => slot.enabled && roundRegistry[slot.id])
    .map((slot, index) => ({
      index,
      slot,
      def: roundRegistry[slot.id],
      introMs: Math.round(d.introMs * timerFactor),
      playMs: Math.round((slot.playMs ?? d.playMs) * timerFactor),
      resultsMs: Math.round(d.resultsMs * timerFactor),
    }));
}

/** Problems with the config, as readable sentences. Empty = all good. */
export function checkConfig(): string[] {
  const problems: string[] = [];
  const word = gameConfig.final.word.toUpperCase();

  for (const slot of gameConfig.rounds) {
    if (slot.enabled && !roundRegistry[slot.id]) {
      problems.push(`Round "${slot.id}" is enabled in game.config.ts but not in rounds/registry.ts (it will be skipped).`);
    }
  }

  const letters = getPlan().map((r) => r.slot.letter).filter((l): l is string => !!l);
  const have = letters.map((l) => l.toUpperCase()).sort().join('');
  const need = word.split('').sort().join('');
  if (have !== need) {
    problems.push(
      `Letters from enabled rounds (${letters.join(', ') || 'none'}) do not spell the final word "${word}".`,
    );
  }
  return problems;
}

/** How many rounds are finished (their letter has been handed out). */
export function roundsCompleted(phase: string, roundIndex: number, planLength: number): number {
  if (phase === 'lobby') return 0;
  if (phase === 'final' || phase === 'end') return planLength;
  return phase === 'results' ? roundIndex + 1 : roundIndex;
}

/** Letters every team has earned so far, in round order. */
export function lettersSoFar(plan: PlannedRound[], phase: string, roundIndex: number): string[] {
  return plan
    .slice(0, roundsCompleted(phase, roundIndex, plan.length))
    .map((r) => r.slot.letter)
    .filter((l): l is string => !!l);
}
