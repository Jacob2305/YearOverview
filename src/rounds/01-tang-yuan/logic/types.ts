// The shape of one team's kitchen. This whole object is shared by every
// phone of the team (one transaction per action). It holds NO positions:
// those are sent separately, many times a second.
//
// Firebase drops empty objects and lists, so `normalize` fills them back in.
// Never store `undefined`: leave the field out instead.

export type Filling = 'bean' | 'sesame';
export type RecipeId = 'bean' | 'sesame' | 'double';

/** A tile on the map, written "col_row", e.g. "3_5". */
export type TileKey = string;

//   dough   raw (lumpy) or kneaded (done), maybe with fillings on top
//   beans   red beans: raw from the crate, mashed (done) on a cutting board
//   sesame  sesame, ready to use
//   plate   an empty clean plate (from the plate stack)
//   dish    a plate with cooked tang yuan from a cooker
//           (no filling = plain dumpling, spoiled = burnt)
//   dirty   a dirty plate (comes back after serving): wash it at the sink
export type ItemKind = 'dough' | 'beans' | 'sesame' | 'plate' | 'dish' | 'dirty';

export interface Item {
  id: string; // unique for the whole game ("i12")
  k: ItemKind;
  done?: boolean; // dough: kneaded. beans: mashed
  bean?: boolean; // fillings (dough or dish)
  sesame?: boolean;
  spoiled?: boolean; // dish: burnt
  // Kneading / mashing. Progress is kept when the worker leaves.
  work?: number; // ms of work done before the current session
  by?: string; // who is working on it right now
  from?: number; // kitchen time the current work session started
}

export interface Pot {
  bean: boolean;
  sesame: boolean;
  at: number; // kitchen time it went in (cookStartedAt)
}

export interface Order {
  id: number; // 0, 1, 2... the same for every team
  recipe: RecipeId;
  at: number; // when it appeared
  until: number; // when it runs out
}

export type LogKind = 'served' | 'expired';
export interface LogEntry {
  n: number; // running number, so phones can spot new entries
  kind: LogKind;
  recipe: RecipeId;
  pts: number; // points won (served) or lost (expired)
  tip: number;
  at: number;
  by?: string;
}

/** Tunables copied into the state when the kitchen is made, so every phone uses the same numbers. */
export interface Cfg {
  map: string[]; // rows of tile letters, no spaces
  kneadMs: number;
  mashMs: number;
  cookMs: number;
  readyMs: number;
  washMs: number; // scrubbing one dirty plate at the sink
  dirtyReturnMs: number; // a served plate comes back dirty after this long
  endAt: number; // kitchen time the round ends
  gapStartMs: number;
  gapEndMs: number;
  lifeMs: Record<RecipeId, number>; // how long an order stays open, by recipe
  maxOpen: number;
  points: Record<RecipeId, number>;
  tipMax: number;
  expiryPenalty: number;
  overflow: TileKey;
}

export interface Kitchen {
  v: 4;
  rev: number; // +1 on every write, so phones can tell which copy is newer
  t: number; // kitchen time everything has been settled up to
  cfg: Cfg;
  plan: string; // planned recipes in order: b = bean, s = sesame, d = double
  players: number; // team size at the start (for star targets)
  nextId: number;
  tiles: Record<TileKey, Item>; // counters, kneading boards, cutting boards: one item each
  pots: Record<TileKey, Pot>;
  floor: Item[]; // overflow spot (disconnected players' things)
  plates: number; // clean plates on the plate stack (L)
  dirty: number; // dirty plates waiting on the dirty-plate spot (R)
  returns: number[]; // kitchen times served plates come back dirty
  washed: number; // plates washed so far
  held: Record<string, Item>; // by player id
  orders: Order[]; // open orders
  orderCount: number; // orders made so far (index into plan)
  nextOrderAt: number;
  points: number;
  served: number;
  missed: number;
  log: LogEntry[]; // the last few events, for Auntie and popups
  logN: number;
  acts: Record<string, number>; // last action number per player (for optimistic updates)
}

export type Action =
  | { type: 'grab'; by: string; tile: TileKey; seq?: number }
  | { type: 'work'; by: string; tile: TileKey; seq?: number }
  | { type: 'stopWork'; by: string; seq?: number }
  // A teammate has been offline for a while: put their things down.
  | { type: 'drop'; by: string; near: TileKey; seq?: number }
  // Dev only (the Lab).
  | { type: 'devSpawn'; by: string; item: DevItem; seq?: number }
  | { type: 'devOrder'; recipe: RecipeId; seq?: number; by?: string }
  | { type: 'devSpoil'; seq?: number; by?: string };

export type DevItem = 'rawDough' | 'kneadedDough' | 'rawBeans' | 'beans' | 'sesame' | 'beanFood' | 'sesameFood' | 'doubleFood' | 'plate' | 'beanDish' | 'plainDish' | 'dirtyPlate';

export type HintCode =
  | 'handsFull' | 'tileFull' | 'nothingHere' | 'kneadFirst' | 'mashFirst' | 'duplicate' | 'cantCombine'
  | 'notFood' | 'potBusy' | 'potEmpty' | 'notReady' | 'needPlate' | 'cookFirst'
  | 'spoiledServe' | 'plainServe' | 'notOrdered' | 'serveHere'
  | 'nothingToWork' | 'cantPutHere' | 'notYet' | 'timeUp' | 'tooSlow'
  | 'noPlates' | 'washFirst' | 'noDirty' | 'keepPlate' | 'sinkOnly';

export type VerbCode = 'take' | 'put' | 'putBack' | 'add' | 'cook' | 'takeOut' | 'serve' | 'trash' | 'none';

export type NameCode = 'rawDough' | 'kneadedDough' | 'rawBeans' | 'beans' | 'sesame' | 'food' | 'plate' | 'dish' | 'plain' | 'sludge' | 'dirtyPlate';

export type WorkCode = 'knead' | 'mash' | 'wash' | 'none';

export interface ActionResult {
  state: Kitchen; // unchanged (same object) when ok is false
  ok: boolean;
  hint?: HintCode;
}
