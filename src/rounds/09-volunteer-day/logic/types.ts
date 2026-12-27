// Shapes used by the garden rules. No React, Firebase or canvas in logic/.

/** What a tree can ask for. Weeds are separate (see Plot.pulled). */
export type Kind = 'water' | 'fly' | 'swarm';
export const KINDS: Kind[] = ['water', 'fly', 'swarm'];

export type Tool = 'seed' | 'water' | 'swat' | 'spray' | 'glove';
export const TOOLS: Tool[] = ['seed', 'water', 'swat', 'spray', 'glove'];

/** The tool that answers each request. */
export const TOOL_FOR: Record<Kind, Tool> = { water: 'water', fly: 'swat', swarm: 'spray' };

export type Phase = 'calm' | 'normal' | 'rush';

/**
 * Counts per player kept in each plot, for the awards:
 * [plant, water, swat, spray, weed, fruit, requests met, total reaction ms]
 */
export const TALLY = ['plant', 'water', 'swat', 'spray', 'weed', 'fruit', 'met', 'react'] as const;
export type TallyName = (typeof TALLY)[number];

/**
 * One plot, exactly as it is stored (one shared key per plot: "plot-0" ... "plot-24").
 * Only times and counts are saved. Growth, requests, weeds and death are
 * worked out from these by `settle`, so every phone gets the same answer.
 * All times are garden time in ms (0 = the garden opened; stops while paused).
 */
export interface Plot {
  v: number; // revision, +1 on every change (older copies are ignored)
  n: number; // planting number: 0 = never planted, +1 each time it is planted
  at: number; // when planting n was planted
  met: number[]; // met[i] = when request i was answered (requests come one at a time, in order)
  half: number; // request index that already has its first swat when swatsNeeded > 1 (-1 = none)
  pulled: number[]; // pulled[j] = when weed patch j was pulled
  fruit: number; // fruits picked from this tree
  done: number; // when the last fruit was picked (-1 = not yet)
  lost: number; // earlier trees in this plot that died
  last: { by: string; tool: string; at: number } | null; // latest action, for teammate feedback
  tally: Record<string, number[]>; // per player id, see TALLY
  dev: { i: number; kind: Kind; at: number } | null; // /dev only: forced request
  ripe: number; // /dev only: forced to fruit at this time (-1 = no)
}

/** Fixed for the whole round, the same on every phone (stored once in the "cfg" key). */
export interface Cfg {
  seed: string;
  players: number; // team size when the round started
  gardenMs: number; // garden length (may be shorter than content.gardenMs in dev)
  noDeath?: boolean; // /dev "trees cannot die"
}

export interface Request { i: number; kind: Kind; at: number; deadline: number; swats: number }
export interface Weed { j: number; at: number; killAt: number }

export type Status = 'empty' | 'growing' | 'fruiting' | 'finished' | 'stump';

/** Everything about a plot at one moment, worked out by `settle`. */
export interface TreeView {
  status: Status;
  n: number;
  growth: number; // 0..1
  stage: number; // 0 seed, 1 sprout, 2 young, 3 big, 4 fruiting, 5 finished
  req: Request | null;
  weed: Weed | null;
  lastMet: { kind: Kind; at: number } | null; // for "someone already did it"
  lastPulledAt: number;
  diedAt: number; // -1 unless a stump / dead
  emptyAt: number; // when the stump goes away
  ripeAt: number; // -1 unless fruiting / finished
  fruitLeft: number;
  lost: number; // trees lost in this plot so far, the current one included if dead
}

export type Action =
  | { type: 'plant'; by: string; n: number }
  | { type: 'meet'; by: string; tool: Tool; n: number; i: number; tap: number }
  | { type: 'pull'; by: string; n: number; j: number; tap: number }
  | { type: 'pick'; by: string; n: number; count: number }
  | { type: 'devForce'; by: string; kind: Kind }
  | { type: 'devRipe'; by: string };

/** Why an action did or did not change the plot. */
export type Code =
  | 'ok'
  | 'dup' // already done by someone (no penalty)
  | 'stale' // for an old tree or a request that is gone (no penalty)
  | 'late' // tapped after the deadline
  | 'wrong' // wrong tool
  | 'none'; // nothing to do here
