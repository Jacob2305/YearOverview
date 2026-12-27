// The one-tree practice: a fixed walk through a tree's whole life. Pure (no
// React, canvas or network), each phone on its own, no timer, and the tree
// can never die: each ask waits for the right tool as long as it takes.
//
//   plant -> water -> fly -> swarm -> weed -> fruit (pick them all) -> done
//
// It hands out the same TreeView the real garden draws, so it looks exactly
// like a plot in the real garden.
import type { VolunteerDayContent } from '../content';
import { TOOL_FOR, type Kind, type Tool, type TreeView } from './types';

export type PracticeStep = 'plant' | 'water' | 'fly' | 'swarm' | 'weed' | 'fruit' | 'done';
export const PRACTICE_STEPS: PracticeStep[] = ['plant', 'water', 'fly', 'swarm', 'weed', 'fruit', 'done'];

/** How grown the tree is during each step (0..1), so you see it grow up. */
const GROWTH: Record<PracticeStep, number> = { plant: 0, water: 0.04, fly: 0.22, swarm: 0.5, weed: 0.78, fruit: 1, done: 1 };
const ASK: Partial<Record<PracticeStep, Kind>> = { water: 'water', fly: 'fly', swarm: 'swarm' };
const FAR = 1e12; // "no deadline"

export interface PracticeState {
  step: PracticeStep;
  at: number; // when this step started (practice ms)
  fromG: number; // growth when this step started (it grows from here)
  picked: number; // fruits picked
}

export const startPractice = (): PracticeState => ({ step: 'plant', at: 0, fromG: 0, picked: 0 });

const next = (s: PracticeState, now: number, g: number): PracticeState => {
  const k = PRACTICE_STEPS.indexOf(s.step);
  return { ...s, step: PRACTICE_STEPS[Math.min(PRACTICE_STEPS.length - 1, k + 1)], at: now, fromG: g };
};

const stageOf = (c: VolunteerDayContent, g: number) => (g >= 1 ? 4 : g >= c.stageAt.big ? 3 : g >= c.stageAt.young ? 2 : g >= c.stageAt.sprout ? 1 : 0);

/** Still growing into this step (the ask shows once it is grown). */
export const growingIn = (c: VolunteerDayContent, s: PracticeState, now: number) =>
  s.step !== 'plant' && s.step !== 'done' && now - s.at < c.practiceGrowMs;

/** The tree as the garden drawing wants it. */
export function practiceView(c: VolunteerDayContent, s: PracticeState, now: number): TreeView {
  const v: TreeView = {
    status: 'empty', n: 1, growth: 0, stage: 0, req: null, weed: null, lastMet: null, lastPulledAt: -1,
    diedAt: -1, emptyAt: -1, ripeAt: -1, fruitLeft: 0, lost: 0,
  };
  if (s.step === 'plant') return v;
  const k = Math.min(1, Math.max(0, (now - s.at) / c.practiceGrowMs));
  const g = s.fromG + (GROWTH[s.step] - s.fromG) * k;
  const grown = !growingIn(c, s, now);
  v.growth = g;
  v.stage = stageOf(c, g);
  v.status = 'growing';
  const ask = ASK[s.step];
  if (ask && grown) v.req = { i: 0, kind: ask, at: s.at + c.practiceGrowMs, deadline: FAR, swats: 0 };
  if (s.step === 'weed' && grown) v.weed = { j: 0, at: s.at + c.practiceGrowMs, killAt: FAR };
  if (s.step === 'fruit' && grown) {
    v.status = 'fruiting';
    v.stage = 4;
    v.ripeAt = s.at + c.practiceGrowMs;
    v.fruitLeft = Math.max(0, c.fruitPerTree - s.picked);
  }
  if (s.step === 'done') { v.status = 'finished'; v.stage = 5; v.growth = 1; v.ripeAt = s.at; }
  return v;
}

export type PracticeCode = 'plant' | 'meet' | 'pull' | 'pick' | 'wrong' | 'wait' | 'none';

/** Tap the practice tree with a tool. Wrong tools only shake it (no lock, no harm). */
export function practiceTap(c: VolunteerDayContent, s: PracticeState, tool: Tool, now: number): { state: PracticeState; code: PracticeCode; kind?: Kind | 'weed' } {
  if (s.step === 'done') return { state: s, code: 'none' };
  if (growingIn(c, s, now)) return { state: s, code: 'wait' };
  const g = GROWTH[s.step];
  if (s.step === 'plant') return tool === 'seed' ? { state: next(s, now, 0), code: 'plant' } : { state: s, code: 'wrong' };
  const ask = ASK[s.step];
  if (ask) return tool === TOOL_FOR[ask] ? { state: next(s, now, g), code: 'meet', kind: ask } : { state: s, code: 'wrong' };
  if (s.step === 'weed') return tool === 'glove' ? { state: next(s, now, g), code: 'pull', kind: 'weed' } : { state: s, code: 'wrong' };
  // Fruit: any tool picks one.
  const picked = s.picked + 1;
  const state = picked >= c.fruitPerTree ? { ...next(s, now, 1), picked } : { ...s, picked };
  return { state, code: 'pick' };
}

/** The tool to point at for this step (null = any tool / nothing to do). */
export function practiceTool(s: PracticeState): Tool | null {
  if (s.step === 'plant') return 'seed';
  const ask = ASK[s.step];
  if (ask) return TOOL_FOR[ask];
  if (s.step === 'weed') return 'glove';
  return null;
}
