// What a trap type looks like. One file per trap type in this folder, plus
// one line in traps/index.ts to register it.
//
// THE RULE OF THIS ROUND: no tells. A trap tree looks exactly like every
// other tree (the harmless decoys too). No shaking, no faces, no warning
// glow. Players learn by dying, by the graves, and by shouting at each other.
// Every trap must still be beatable once you know it (a window of at least
// ~0.4 s at normal speed).
//
// Traps never send their own positions over the network. A team only shares
// "trap X started at time T" (proximity traps), and timer traps run on the
// round clock, so every phone plays the same thing.
//
// Drawing: the canvas is already moved to world units. Draw at (x, -y):
// y is "up" in the game world, but the canvas counts y downwards.

export type DeathKind =
  | 'squash' | 'launch' | 'bush' | 'fall' | 'eaten' | 'bonk' | 'away' | 'stall' | 'practice' | 'shot' | 'yank'
  | 'whack' | 'roll' | 'spike' | 'splash' | 'sky' | 'bang' | 'cannon' | 'pancake' | 'restTree';

/** One trap placed in the world (see content.ts). Extra fields are per type. */
export interface TrapDef {
  id: string; // unique, letters/digits/- only, and NOT ending in "-<number>" (that is used for re-arm cycles)
  type: string; // a key of trapTypes in traps/index.ts
  x: number;
  y: number;
  triggerRadius?: number;
  triggerX?: number; // default: x
  triggerY?: number; // default: y
  harmless?: boolean; // practice: you "die" but pop right back
  resetMs?: number; // once traps: back to new this long after going off (default content.onceResetMs, 0 = never)
  [param: string]: unknown;
}

export interface Pt { x: number; y: number }

/** Something hikers cannot walk through: a circle, or a fat line from (x, y) to (x2, y2). */
export interface Solid { x: number; y: number; r: number; x2?: number; y2?: number }

export interface TrapEnv {
  /** Milliseconds since the latest go of this trap for this team, or null if not yet (or it reset). */
  e: number | null;
  /** Round clock in ms (same on all phones, stops while paused). Timer traps use this. */
  now: number;
  /** Fixed step length in ms (only meaningful in update). */
  dt: number;
  /** My own living hiker, or null (dead, at the top, or watching another team). */
  me: (Pt & { r: number; still: boolean }) | null;
  /** The other living hikers of the team being shown (latest known). */
  others: Pt[];
  /** Memory for this trap on this phone. Cleared every time my hiker respawns. */
  local: Record<string, number>;
  /** How long a tree rests after its move before it can go again (content.rearmMs). */
  rearm: number;
}

export interface TreeOpts {
  h: number; // height in world units
  kind?: number; // which tree shape (0-2), the same few shapes for every tree
  angle?: number; // canvas rotation in radians (+ = clockwise on screen)
  alpha?: number;
}

/** Drawing helpers given to traps (made in render/). */
export interface TrapArt {
  /** A tree whose trunk stands at WORLD (x, y). Exactly like every other tree. */
  tree(g: CanvasRenderingContext2D, x: number, y: number, o: TreeOpts): void;
  /** A grey boulder sitting at WORLD (x, y), radius r. */
  rock(g: CanvasRenderingContext2D, x: number, y: number, r: number): void;
  /**
   * A rest stop (log seats round a campfire, a flag, and a shade tree at
   * content.restStopTree), exactly like the real ones. tilt: how far over the
   * shade tree has fallen (0 standing .. 1 flat).
   */
  restStop(g: CanvasRenderingContext2D, x: number, y: number, name: string, reached: boolean, now: number, tilt?: number): void;
  /** The red summit flag, exactly like the real one. */
  flag(g: CanvasRenderingContext2D, x: number, y: number, now: number): void;
  /** Centred text at CANVAS (x, cy), i.e. pass -worldY. */
  label(g: CanvasRenderingContext2D, x: number, cy: number, text: string, size: number, color?: string, bg?: string): void;
  colors: { ink: string; trunk: string; water: string; waterLight: string; floor: string; plateau: string; cliff: string; stone: string; wood: string };
}

export interface TrapType {
  /** World box the trap can touch: [x0, y0, x1, y1] (culling and "is it near me"). */
  box(def: TrapDef): [number, number, number, number];
  /** Proximity traps: where they are set off from (radius 0 = never). */
  trigger?(def: TrapDef): { x: number; y: number; r: number };
  /**
   * Re-arming proximity traps: how long one go (the move itself) lasts in ms.
   * content.rearmMs later the trap is ready again, and the next hiker in the
   * trigger circle sets it off again (a new cycle).
   * Leave out for traps that go off once (they reset after content.onceResetMs, or a def.resetMs).
   */
  goMs?(def: TrapDef): number;
  /** Every fixed step on this phone. Return a DeathKind to kill MY hiker. */
  update?(def: TrapDef, env: TrapEnv): DeathKind | null;
  /** What blocks walking right now (standing trees, a shut gate...). */
  solids?(def: TrapDef, env: TrapEnv): Solid[];
  /** Flat things on the ground (drawn under everything). */
  drawGround?(g: CanvasRenderingContext2D, def: TrapDef, env: TrapEnv, art: TrapArt): void;
  /** Upright things (sorted with trees and hikers by y). */
  draw?(g: CanvasRenderingContext2D, def: TrapDef, env: TrapEnv, art: TrapArt): void;
  /** y used to sort `draw` with other upright things (default def.y). */
  sortY?(def: TrapDef): number;
  /** Lab "show hitboxes": draw the danger areas and ranges. */
  debug?(g: CanvasRenderingContext2D, def: TrapDef, env: TrapEnv): void;
  /** Spots where decor (grass, rocks, flowers) must not go. */
  clear?(def: TrapDef): (Pt & { r: number })[];
}
