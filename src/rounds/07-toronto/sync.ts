// Talking to teammates' phones. Uses RoundNet only (never Firebase).
// Shared keys of a team:
//   plan     { seq: [guesser id per turn], names: [their names] }   first phone writes it
//   t-<turn> { v, c, r }   see logic/cards.ts                       changed in transactions
//   remote   { on }        NOT IN PERSON MODE, anyone on the team can switch it
// Each phone also sends a tiny state: { tilt: 'on' | 'off' } so the judge knows.
import { useEffect, useState } from 'react';
import type { NetPlayer, RoundNet } from '../types';
import { applyAction, turnKey, type Action, type TurnRec } from './logic/cards';
import { readPlan, skipTurn, type MarkWindow, type TeamPlan } from './logic/turns';

export const PLAN_KEY = 'plan';
export const REMOTE_KEY = 'remote';

/** Is NOT IN PERSON MODE on for my team? (off until somebody taps it) */
export function readRemote(shared: Record<string, unknown>): boolean {
  return (shared[REMOTE_KEY] as { on?: unknown } | undefined)?.on === true;
}

/** Switch NOT IN PERSON MODE for the whole team. */
export function sendRemote(net: RoundNet, on: boolean) {
  return net.updateShared<{ on: boolean }>(REMOTE_KEY, () => ({ on }));
}

/** Every shared value of my team, live. */
export function useTeamShared(net: RoundNet): Record<string, unknown> {
  const [shared, setShared] = useState<Record<string, unknown>>({});
  useEffect(() => net.onShared(net.me.teamId, setShared), [net]);
  return shared;
}

/** Every teammate's small state, live. */
export function useTeamStates(net: RoundNet): Record<string, unknown> {
  const [states, setStates] = useState<Record<string, unknown>>({});
  useEffect(() => net.onStates(net.me.teamId, setStates), [net]);
  return states;
}

/** Save the turn order once (the first phone wins, everyone then uses that one). */
export function savePlan(net: RoundNet, plan: TeamPlan): Promise<boolean> {
  return net.setOnce(PLAN_KEY, plan).catch(() => false);
}

/** Mark a card. The transaction checks the turn's current card, so a double mark counts once. */
export function sendAction(net: RoundNet, a: Action, window: MarkWindow) {
  return net.updateShared<TurnRec>(turnKey(a.turn), (cur) => applyAction(cur, a, window));
}

/** "Skip my turn" (or a judge skipping an absent guesser). */
export function sendSkip(net: RoundNet, fallback: TeamPlan, turn: number, who: string, teammates: readonly NetPlayer[]) {
  return net.updateShared<TeamPlan>(PLAN_KEY, (cur) => skipTurn(readPlan(cur) ?? fallback, turn, who, teammates));
}
