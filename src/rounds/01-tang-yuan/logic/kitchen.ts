// The kitchen rules, as pure functions. No React, Firebase or canvas here.
//
//   settle(state, now)            apply everything that finished by `now`
//   applyAction(state, a, now)    one Grab / Work / ... by one player
//
// `now` is kitchen time in ms (0 = kitchen opens). Timers are stored as start
// times (pot.at, item.from, order.until...), never counted down, so the result
// is the same on every phone and nothing is ever applied twice.
// Invalid actions return the same state with ok=false and a hint code.
//
// The cooking steps:
//   dough → knead it on a kneading board (K)
//   red beans → mash them on a cutting board (M)        (sesame is ready to use)
//   put sesame / mashed red bean onto the kneaded dough
//   → cooker (P) → hold an empty plate (L) and take it out → serve at the window (O)
//   → the plate comes back dirty (R) → wash it at the sink (W) → back on the stack (L)
// Rules: storage (crates and the plate stack) needs EMPTY hands. Unmashed
// beans go onto nothing. Plain dough can be cooked but nobody orders it.
// There are only a few plates (content.plates): no clean plate, no serving.
// Food left too long in a cooker burns: it is trashed by itself, the cooker is free again.
import type { TangYuanContent } from '../content';
import { compactMap, key, readMap, unkey, type KitchenMap, type TileType } from './map';
import { makePlan, matchOrder, orderGap, orderLife, planRecipe, recipeOf, tipFor } from './orders';
import type {
  Action, ActionResult, Cfg, DevItem, HintCode, Item, Kitchen, NameCode, Order, Pot, RecipeId, TileKey, VerbCode, WorkCode,
} from './types';

// ---------------------------------------------------------------------------
// Making a kitchen

/** The parts of content a kitchen needs (the practice kitchen passes its own map and times). */
export type KitchenContent = Pick<TangYuanContent,
  'map' | 'overflowSpot' | 'kitchenMs' | 'kneadMs' | 'mashMs' | 'cookMs' | 'readyMs' | 'washMs' | 'dirtyReturnMs' | 'plates' | 'orders' | 'points' | 'tipMax' | 'expiryPenalty'>;

export function makeCfg(c: KitchenContent, kitchenMs: number): Cfg {
  // A shorter round (dev timer factors) gets faster orders, but not silly fast.
  const scale = Math.max(0.35, Math.min(1, kitchenMs / c.kitchenMs));
  const life = c.orders.lifeMs;
  return {
    map: compactMap(c.map),
    kneadMs: c.kneadMs, mashMs: c.mashMs, cookMs: c.cookMs, readyMs: c.readyMs,
    washMs: c.washMs, dirtyReturnMs: c.dirtyReturnMs,
    endAt: kitchenMs,
    gapStartMs: c.orders.gapStartMs * scale, gapEndMs: c.orders.gapEndMs * scale,
    lifeMs: { bean: life.bean * scale, sesame: life.sesame * scale, double: life.double * scale },
    maxOpen: c.orders.maxOpen,
    points: { ...c.points },
    tipMax: c.tipMax, expiryPenalty: c.expiryPenalty,
    overflow: key(c.overflowSpot[0], c.overflowSpot[1]),
  };
}

export function createKitchen(o: { content: KitchenContent; seed: string; players: number; kitchenMs: number; plan?: string }): Kitchen {
  const c = o.content;
  const cfg = makeCfg(c, o.kitchenMs);
  const s: Kitchen = {
    v: 4, rev: 0, t: 0, cfg,
    plan: o.plan ?? makePlan(o.seed, c.orders.planLength, c.orders.singlesFirst, c.orders.doubleChance),
    players: o.players,
    nextId: 1,
    tiles: {}, pots: {}, floor: [], held: {},
    plates: c.plates, dirty: 0, returns: [], washed: 0,
    orders: [], orderCount: 0, nextOrderAt: 0,
    points: 0, served: 0, missed: 0,
    log: [], logN: 0, acts: {},
  };
  // The first order appears right away.
  addOrder(s, 0);
  s.nextOrderAt = orderGap(cfg, 0);
  return s;
}

/** Firebase drops empty objects and lists. Put them back. */
export function normalize(raw: unknown): Kitchen {
  const s = raw as Kitchen;
  const list = <T>(x: unknown): T[] => (Array.isArray(x) ? x.filter((v) => v != null) : x && typeof x === 'object' ? Object.values(x) : []) as T[];
  return {
    ...s,
    cfg: { ...s.cfg, map: list<string>(s.cfg.map) },
    tiles: s.tiles ?? {}, pots: s.pots ?? {}, held: s.held ?? {}, acts: s.acts ?? {},
    floor: list(s.floor), orders: list(s.orders), log: list(s.log), returns: list<number>(s.returns),
    plates: s.plates ?? 0, dirty: s.dirty ?? 0, washed: s.washed ?? 0,
  };
}

const clone = <T>(x: T): T => structuredClone(x);
export const mapOf = (s: Kitchen): KitchenMap => readMap(s.cfg.map);

// ---------------------------------------------------------------------------
// Small item helpers

export function nameOf(it: Item): NameCode {
  switch (it.k) {
    case 'dough': return !it.done ? 'rawDough' : it.bean || it.sesame ? 'food' : 'kneadedDough';
    case 'beans': return it.done ? 'beans' : 'rawBeans';
    case 'sesame': return 'sesame';
    case 'plate': return 'plate';
    case 'dish': return it.bean || it.sesame ? 'dish' : 'plain';
    case 'dirty': return 'dirtyPlate';
  }
}

/** Kneaded dough with a filling: ready for a cooker. */
export const isFood = (it?: Item) => !!it && it.k === 'dough' && !!it.done && (!!it.bean || !!it.sesame);
export const isDish = (it?: Item) => !!it && it.k === 'dish';

/** How long a work station needs for this item (0 = nothing to do here). */
export function workNeed(cfg: Cfg, type: TileType | null, it?: Item): number {
  if (!it || it.done) return 0;
  if (type === 'K' && it.k === 'dough') return cfg.kneadMs;
  if (type === 'M' && it.k === 'beans') return cfg.mashMs;
  if (type === 'W' && it.k === 'dirty') return cfg.washMs;
  return 0;
}

export function workCode(type: TileType | null): WorkCode {
  return type === 'K' ? 'knead' : type === 'M' ? 'mash' : type === 'W' ? 'wash' : 'none';
}

/** Work progress 0..1 of the item on a station at `now`. */
export function workProgress(cfg: Cfg, type: TileType | null, it: Item | undefined, now: number): number {
  const need = workNeed(cfg, type, it);
  if (!it || !need) return 0;
  const live = it.by != null && it.from != null ? Math.max(0, now - it.from) : 0;
  return Math.min(1, ((it.work ?? 0) + live) / need);
}

export type PotStage = 'cooking' | 'ready';
/** Where a cooker is: cooking (p = 0..1 cooked) or ready (p = 0..1 of the ready time used; then it burns, see burnPot). */
export function potStage(cfg: Cfg, pot: Pot, now: number): { stage: PotStage; p: number; leftMs: number } {
  const t = now - pot.at;
  if (t < cfg.cookMs) return { stage: 'cooking', p: Math.max(0, t / cfg.cookMs), leftMs: cfg.cookMs - t };
  return { stage: 'ready', p: Math.min(1, (t - cfg.cookMs) / cfg.readyMs), leftMs: Math.max(0, cfg.cookMs + cfg.readyMs - t) };
}

/** Every item in the kitchen, wherever it is (for tests and the Lab). */
export function allItems(s: Kitchen): Item[] {
  return [...Object.values(s.tiles), ...Object.values(s.held), ...s.floor];
}

/** Every plate in the kitchen: clean on the stack, in use, dirty, or on its way back. Never changes (except dev spawns). */
export function totalPlates(s: Kitchen): number {
  const inUse = allItems(s).filter((it) => it.k === 'plate' || it.k === 'dish' || it.k === 'dirty').length;
  return s.plates + s.dirty + s.returns.length + inUse;
}

/** Which tile, if any, this player is working at. */
export function workingAt(s: Kitchen, by: string): TileKey | null {
  for (const k of Object.keys(s.tiles)) if (s.tiles[k].by === by) return k;
  return null;
}

// ---------------------------------------------------------------------------
// settle: apply everything that happened up to `now`, in time order

type Ev = { at: number; rank: number; run: (s: Kitchen) => void };

function nextEvent(s: Kitchen, until: number): Ev | null {
  const m = mapOf(s);
  let best: Ev | null = null;
  const offer = (e: Ev) => {
    if (e.at > until) return;
    if (!best || e.at < best.at || (e.at === best.at && e.rank < best.rank)) best = e;
  };
  // 1. Kneading / mashing that finishes (sorted keys so every phone does ties the same way).
  for (const k of Object.keys(s.tiles).sort()) {
    const it = s.tiles[k];
    if (it.by == null || it.from == null) continue;
    const need = workNeed(s.cfg, m.type(k), it);
    if (!need) continue;
    offer({ at: it.from + need - (it.work ?? 0), rank: 1, run: (x) => finishWork(x, k) });
  }
  // 1b. Served plates coming back dirty (the earliest first).
  if (s.returns.length) {
    const at = Math.min(...s.returns);
    offer({ at, rank: 2, run: (x) => { x.returns.splice(x.returns.indexOf(at), 1); x.dirty++; } });
  }
  // 1c. Food left too long in a cooker burns: it is thrown away, the cooker is free again.
  for (const k of Object.keys(s.pots).sort()) {
    offer({ at: s.pots[k].at + s.cfg.cookMs + s.cfg.readyMs, rank: 2, run: (x) => burnPot(x, k) });
  }
  // 2. Orders running out.
  s.orders.forEach((o) => offer({ at: o.until, rank: 3, run: (x) => expireOrder(x, o.id) }));
  // 3. The next planned order.
  if (s.nextOrderAt < s.cfg.endAt) {
    offer({
      at: s.nextOrderAt, rank: 4,
      run: (x) => {
        const at = x.nextOrderAt;
        if (x.orders.length < x.cfg.maxOpen) addOrder(x, at);
        x.nextOrderAt = at + orderGap(x.cfg, at);
      },
    });
  }
  return best;
}

export function settle(s0: Kitchen, now: number): Kitchen {
  const until = Math.min(now, s0.cfg.endAt);
  if (!(until > s0.t)) return s0;
  if (!nextEvent(s0, until)) return { ...s0, t: until };
  const s = clone(s0);
  for (let guard = 0; guard < 5000; guard++) {
    const ev = nextEvent(s, until);
    if (!ev) break;
    s.t = Math.max(s.t, ev.at);
    ev.run(s);
  }
  s.t = until;
  return s;
}

function finishWork(s: Kitchen, k: TileKey) {
  const it = s.tiles[k];
  if (it.k === 'dirty') {
    // Washed: the clean plate goes straight back onto the plate stack.
    delete s.tiles[k];
    s.plates++;
    s.washed++;
    return;
  }
  stopItemWork(it, null);
  delete it.work;
  it.done = true;
}

function addOrder(s: Kitchen, at: number, recipe?: RecipeId) {
  const id = s.orderCount++;
  const r = recipe ?? planRecipe(s.plan, id);
  const o: Order = { id, recipe: r, at, until: at + orderLife(s.cfg, r) };
  s.orders.push(o);
}

/** "If none are open, send one right away." */
function refillIfEmpty(s: Kitchen, at: number) {
  if (s.orders.length === 0 && at < s.cfg.endAt) {
    addOrder(s, at);
    s.nextOrderAt = at + orderGap(s.cfg, at);
  }
}

function pushLog(s: Kitchen, e: Omit<Kitchen['log'][number], 'n'>) {
  s.logN++;
  s.log.push({ n: s.logN, ...e });
  if (s.log.length > 6) s.log.splice(0, s.log.length - 6);
}

function expireOrder(s: Kitchen, id: number) {
  const i = s.orders.findIndex((o) => o.id === id);
  if (i < 0) return;
  const [o] = s.orders.splice(i, 1);
  s.missed++;
  const lost = Math.min(s.points, s.cfg.expiryPenalty);
  s.points -= lost;
  pushLog(s, { kind: 'expired', recipe: o.recipe, pts: lost, tip: 0, at: o.until });
  refillIfEmpty(s, o.until);
}

/** Cooked for too long: the food goes in the trash by itself. The cooker stays and can be used again. */
function burnPot(s: Kitchen, k: TileKey) {
  const at = s.pots[k].at + s.cfg.cookMs + s.cfg.readyMs;
  delete s.pots[k];
  pushLog(s, { kind: 'burnt', tile: k, pts: 0, tip: 0, at });
}

/** Bank the current work session into `work` (progress is kept). */
function stopItemWork(it: Item, now: number | null) {
  if (it.by == null) return;
  if (now != null && it.from != null) it.work = (it.work ?? 0) + Math.max(0, now - it.from);
  delete it.by;
  delete it.from;
}

function stopWorkOf(s: Kitchen, by: string, now: number): boolean {
  let any = false;
  for (const k of Object.keys(s.tiles)) {
    if (s.tiles[k].by === by) { stopItemWork(s.tiles[k], now); any = true; }
  }
  return any;
}

// ---------------------------------------------------------------------------
// Grab: what would happen, and doing it

export interface GrabPlan {
  verb: VerbCode;
  what?: NameCode;
  hint?: HintCode;
  run?: (s: Kitchen) => void; // mutates a copy; only when there is no hint
}

const fail = (hint: HintCode): GrabPlan => ({ verb: 'none', hint });

// Storage: an endless supply of one thing. Taking needs EMPTY hands.
// (The plate stack is not endless: see 'L' in planGrab.)
const STORAGE: Partial<Record<TileType, { name: NameCode; make: () => Omit<Item, 'id'> }>> = {
  D: { name: 'rawDough', make: () => ({ k: 'dough' }) },
  B: { name: 'rawBeans', make: () => ({ k: 'beans' }) },
  S: { name: 'sesame', make: () => ({ k: 'sesame' }) },
};

const newId = (s: Kitchen) => `i${s.nextId++}`;

/** Put a filling on kneaded dough. Returns the hint if it does not work. */
function combineHint(a: Item, b: Item): HintCode | null {
  if (a.k === 'plate' || b.k === 'plate' || a.k === 'dish' || b.k === 'dish' || a.k === 'dirty' || b.k === 'dirty') return 'tileFull';
  const dough = a.k === 'dough' ? a : b.k === 'dough' ? b : null;
  const fill = dough === a ? b : a;
  if (!dough || fill.k === 'dough') return 'cantCombine';
  if (fill.k === 'beans' && !fill.done) return 'mashFirst';
  if (!dough.done) return 'kneadFirst';
  if ((fill.k === 'beans' && dough.bean) || (fill.k === 'sesame' && dough.sesame)) return 'duplicate';
  return null;
}
function addFilling(dough: Item, fill: Item) {
  if (fill.k === 'beans') dough.bean = true;
  if (fill.k === 'sesame') dough.sesame = true;
}

export function planGrab(s: Kitchen, by: string, tile: TileKey, now: number): GrabPlan {
  const m = mapOf(s);
  const type = m.type(tile);
  const H = s.held[by];
  if (!type) return fail('nothingHere');

  // Storage (crates, plate stack): empty hands only.
  const store = STORAGE[type];
  if (store) {
    if (!H) return { verb: 'take', what: store.name, run: (x) => { x.held[by] = { id: newId(x), ...store.make() }; } };
    // Put a fresh thing back where it came from.
    if (nameOf(H) === store.name && !H.work) return { verb: 'putBack', run: (x) => { delete x.held[by]; } };
    return fail('handsFull');
  }

  switch (type) {
    case 'L': {
      // The plate stack: a few clean plates, shared by the team.
      if (!H) {
        if (s.plates <= 0) return fail('noPlates');
        return { verb: 'take', what: 'plate', run: (x) => { x.plates--; x.held[by] = { id: newId(x), k: 'plate' }; } };
      }
      if (H.k === 'plate') return { verb: 'putBack', run: (x) => { delete x.held[by]; x.plates++; } };
      if (H.k === 'dirty') return fail('washFirst');
      return fail('handsFull');
    }

    case 'R': {
      // Dirty plates come back here after serving.
      if (!H) {
        if (s.dirty <= 0) return fail('noDirty');
        return { verb: 'take', what: 'dirtyPlate', run: (x) => { x.dirty--; x.held[by] = { id: newId(x), k: 'dirty' }; } };
      }
      if (H.k === 'dirty') return { verb: 'putBack', run: (x) => { delete x.held[by]; x.dirty++; } };
      return fail('handsFull');
    }

    case 'W': {
      // The sink: one dirty plate at a time, then tap Wash.
      const T = s.tiles[tile];
      if (!H && !T) return fail('nothingHere');
      if (!H && T) {
        return { verb: 'take', what: nameOf(T), run: (x) => { const it = x.tiles[tile]; stopItemWork(it, now); delete x.tiles[tile]; x.held[by] = it; } };
      }
      if (T) return fail('tileFull');
      if (H!.k !== 'dirty') return fail('sinkOnly');
      return { verb: 'put', run: (x) => { x.tiles[tile] = x.held[by]; delete x.held[by]; } };
    }

    case 'C': case 'K': case 'M': {
      const T = s.tiles[tile];
      if (!H && !T) return fail('nothingHere');
      if (!H && T) {
        return { verb: 'take', what: nameOf(T), run: (x) => { const it = x.tiles[tile]; stopItemWork(it, now); delete x.tiles[tile]; x.held[by] = it; } };
      }
      if (H && !T) return { verb: 'put', run: (x) => { x.tiles[tile] = x.held[by]; delete x.held[by]; } };
      // Both: try to put a filling on kneaded dough.
      const h = combineHint(H!, T!);
      if (h) return fail(h);
      if (H!.k === 'dough') {
        return { verb: 'add', what: nameOf(T!), run: (x) => { addFilling(x.held[by], x.tiles[tile]); delete x.tiles[tile]; } };
      }
      return { verb: 'add', what: nameOf(H!), run: (x) => { addFilling(x.tiles[tile], x.held[by]); delete x.held[by]; } };
    }

    case 'P': {
      const pot = s.pots[tile];
      if (pot) {
        // Taking it out: only onto an empty plate.
        const st = potStage(s.cfg, pot, now);
        if (H && H.k === 'dirty') return fail('washFirst');
        if (H && H.k !== 'plate') return fail(H.k === 'dough' && H.done ? 'potBusy' : 'needPlate');
        if (st.stage === 'cooking') return fail('notReady');
        if (!H) return fail('needPlate');
        const plain = !pot.bean && !pot.sesame;
        return {
          verb: 'takeOut', what: plain ? 'plain' : 'dish',
          run: (x) => {
            const p = x.pots[tile];
            const plate = x.held[by];
            x.held[by] = { id: plate.id, k: 'dish', ...(p.bean ? { bean: true } : {}), ...(p.sesame ? { sesame: true } : {}) };
            delete x.pots[tile];
          },
        };
      }
      if (!H) return fail('potEmpty');
      if (H.k === 'plate') return fail('potEmpty');
      if (H.k === 'dirty') return fail('washFirst');
      if (H.k === 'dish') return fail('handsFull');
      if (H.k === 'beans' && !H.done) return fail('mashFirst');
      if (H.k !== 'dough') return fail('notFood');
      if (!H.done) return fail('kneadFirst');
      // Plain kneaded dough may go in too: it becomes a plain dumpling nobody ordered.
      return {
        verb: 'cook',
        run: (x) => { const f = x.held[by]; x.pots[tile] = { bean: !!f.bean, sesame: !!f.sesame, at: now }; delete x.held[by]; },
      };
    }

    case 'O': {
      if (!H) return fail('serveHere');
      if (H.k !== 'dish') return fail(H.k === 'dough' && H.done ? 'cookFirst' : 'serveHere');
      if (!H.bean && !H.sesame) return fail('plainServe');
      const order = matchOrder(s.orders, H);
      if (!order) return fail('notOrdered');
      return { verb: 'serve', run: (x) => serve(x, by, order.id, now) };
    }

    case 'X': {
      if (!H) return fail('nothingHere');
      // Plates are few: never thrown away.
      if (H.k === 'plate' || H.k === 'dirty') return fail('keepPlate');
      // Trashing a dish throws the food away; you keep the empty plate.
      if (H.k === 'dish') return { verb: 'trash', run: (x) => { x.held[by] = { id: x.held[by].id, k: 'plate' }; } };
      return { verb: 'trash', run: (x) => { delete x.held[by]; } };
    }

    case '.': {
      if (tile === s.cfg.overflow && s.floor.length) {
        if (H) return fail('handsFull');
        return { verb: 'take', what: nameOf(s.floor[s.floor.length - 1]), run: (x) => { x.held[by] = x.floor.pop()!; } };
      }
      return fail(H ? 'cantPutHere' : 'nothingHere');
    }
  }
  return fail('nothingHere');
}

function serve(s: Kitchen, by: string, orderId: number, now: number) {
  const i = s.orders.findIndex((o) => o.id === orderId);
  const [o] = s.orders.splice(i, 1);
  const tip = tipFor(s.cfg, o, now);
  const pts = s.cfg.points[o.recipe] + tip;
  s.points += pts;
  s.served++;
  pushLog(s, { kind: 'served', recipe: o.recipe, pts, tip, at: now, by });
  delete s.held[by]; // the plate goes out with the food...
  s.returns.push(now + s.cfg.dirtyReturnMs); // ...and comes back dirty a bit later
  refillIfEmpty(s, now);
}

// ---------------------------------------------------------------------------
// Work: start kneading (kneading board), mashing (cutting board) or washing (sink)

export function planWork(s: Kitchen, by: string, tile: TileKey): { code: WorkCode; hint?: HintCode; busyMe?: boolean } {
  const type = mapOf(s).type(tile);
  const it = s.tiles[tile];
  if (!workNeed(s.cfg, type, it)) return { code: workCode(type), hint: 'nothingToWork' };
  return { code: workCode(type), busyMe: it.by === by };
}

// ---------------------------------------------------------------------------
// Disconnects: put what they hold on the nearest free counter

function nearestFreeCounter(s: Kitchen, near: TileKey): TileKey | null {
  const m = mapOf(s);
  const [nx, ny] = unkey(near);
  let best: TileKey | null = null;
  let bestD = Infinity;
  for (const k of m.all('C')) {
    if (s.tiles[k] || !m.reachable(k)) continue;
    const [x, y] = unkey(k);
    const d = Math.abs(x - nx) + Math.abs(y - ny);
    if (d < bestD) { bestD = d; best = k; }
  }
  return best;
}

function placeLoose(s: Kitchen, it: Item, near: TileKey) {
  const k = nearestFreeCounter(s, near);
  if (k) s.tiles[k] = it;
  else s.floor.push(it);
}

function devItem(s: Kitchen, kind: DevItem): Item {
  const id = newId(s);
  switch (kind) {
    case 'rawDough': return { id, k: 'dough' };
    case 'kneadedDough': return { id, k: 'dough', done: true };
    case 'rawBeans': return { id, k: 'beans' };
    case 'beans': return { id, k: 'beans', done: true };
    case 'sesame': return { id, k: 'sesame' };
    case 'beanFood': return { id, k: 'dough', done: true, bean: true };
    case 'sesameFood': return { id, k: 'dough', done: true, sesame: true };
    case 'doubleFood': return { id, k: 'dough', done: true, bean: true, sesame: true };
    case 'plate': return { id, k: 'plate' };
    case 'beanDish': return { id, k: 'dish', bean: true };
    case 'plainDish': return { id, k: 'dish' };
    case 'dirtyPlate': return { id, k: 'dirty' };
  }
}

// ---------------------------------------------------------------------------
// applyAction

export function applyAction(s0: Kitchen, a: Action, now: number): ActionResult {
  const no = (hint?: HintCode): ActionResult => ({ state: s0, ok: false, hint });
  if (now < 0) return no('notYet');
  if (now >= s0.cfg.endAt && a.type !== 'drop') return no('timeUp');
  const base = settle(s0, now);
  const t = Math.max(now, base.t); // never act in the past of the shared state
  let s: Kitchen;

  switch (a.type) {
    case 'grab': {
      const p = planGrab(base, a.by, a.tile, t);
      if (p.hint || !p.run) return no(p.hint);
      s = clone(base);
      p.run(s);
      break;
    }
    case 'work': {
      const p = planWork(base, a.by, a.tile);
      if (p.hint) return no(p.hint);
      if (p.busyMe) return no();
      s = clone(base);
      stopWorkOf(s, a.by, t);
      const it = s.tiles[a.tile];
      stopItemWork(it, t); // someone else was working here: bank their part
      it.by = a.by;
      it.from = t;
      break;
    }
    case 'stopWork': {
      if (!workingAt(base, a.by)) return no();
      s = clone(base);
      stopWorkOf(s, a.by, t);
      break;
    }
    case 'drop': {
      if (!base.held[a.by] && !workingAt(base, a.by)) return no();
      s = clone(base);
      stopWorkOf(s, a.by, t);
      const it = s.held[a.by];
      if (it) { delete s.held[a.by]; placeLoose(s, it, a.near); }
      break;
    }
    case 'devSpawn': {
      s = clone(base);
      const it = devItem(s, a.item);
      if (!s.held[a.by]) s.held[a.by] = it;
      else placeLoose(s, it, s.cfg.overflow);
      break;
    }
    case 'devOrder': {
      s = clone(base);
      addOrder(s, t, a.recipe);
      break;
    }
    case 'devSpoil': {
      s = clone(base);
      for (const k of Object.keys(s.pots)) s.pots[k].at = Math.min(s.pots[k].at, t - s.cfg.cookMs - s.cfg.readyMs - 1);
      break;
    }
  }
  s.rev = (s.rev ?? 0) + 1;
  if (a.seq != null && a.by) s.acts[a.by] = a.seq;
  return { state: s, ok: true };
}

// Re-exported so the UI only needs this one module.
export { key, unkey, readMap, recipeOf };
