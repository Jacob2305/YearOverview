// Simple cooking bots for the Lab (/dev/round/tang-yuan). Each bot is a
// "phone": it has its own RoundNet from the fake net and goes through the
// same transactions as a real player. It skips the tutorial (marks itself
// ready at once), then every few hundred ms looks at the kitchen, picks the
// most useful next step, walks there and does it.
import type { RoundNet } from '../types';
import type { TangYuanContent } from './content';
import { isFood, mapOf, potStage, workingAt, workNeed } from './logic/kitchen';
import { compactMap, readMap, unkey, type TileType } from './logic/map';
import { fillingsOf, recipeOf } from './logic/orders';
import type { Filling, HintCode, Item, Kitchen, RecipeId, TileKey } from './logic/types';
import { findPath, standSpots } from './play/movement';
import { watchOpening } from './play/opening';
import { createKitchenSync, createPositions } from './sync';

/** Shared between bots so two bots don't run for the same thing. */
export type Claims = Map<TileKey, { by: string; until: number }>;

interface Goal { tile: TileKey; act: 'grab' | 'work'; since: number }

export function startBot(o: {
  net: RoundNet;
  content: TangYuanContent;
  seed: string;
  kitchenMs: number;
  tutorialMs: number;
  countdownMs: number;
  claims: Claims;
  index: number; // spawn slot
}): { stop: () => void } {
  const c = o.content;
  const me = o.net.me.id;
  const map = readMap(compactMap(c.map));
  const opening = watchOpening(o.net, o.tutorialMs, o.countdownMs);
  const stopOpening = opening.start();
  opening.markReady(); // bots don't need the how-to
  const clock = () => opening.kitchenClock();
  const sync = createKitchenSync({ net: o.net, content: c, seed: o.seed, kitchenMs: o.kitchenMs, players: () => o.net.teammates.length, clock });
  sync.ensure();
  const positions = createPositions(o.net);
  const sp = c.spawns[o.index % c.spawns.length];
  const pos = { x: sp[0] + 0.5, y: sp[1] + 0.5, fx: 0, fy: 1 };
  let goal: Goal | null = null;
  let path: [number, number][] = [];
  let workingOn: TileKey | null = null;
  let nextThink = 0;
  let lastHint: { tile: TileKey; hint: HintCode } | null = null;
  let heldSince = 0;
  let lastClock = clock();
  let lastHeldId = '';

  const claimedByOther = (k: TileKey) => {
    const cl = o.claims.get(k);
    return !!cl && cl.by !== me && cl.until > performance.now();
  };
  const claim = (k: TileKey) => o.claims.set(k, { by: me, until: performance.now() + 6000 });

  // ---- reading the kitchen --------------------------------------------------
  const tilesOf = (t: TileType) => map.all(t).filter((k) => map.reachable(k));
  const freeOf = (v: Kitchen, t: TileType) => tilesOf(t).filter((k) => !v.tiles[k] && !claimedByOther(k));
  const nearest = (ks: TileKey[]) => {
    let best: TileKey | null = null, bd = Infinity;
    for (const k of ks) { const [x, y] = unkey(k); const d = Math.abs(x + 0.5 - pos.x) + Math.abs(y + 0.5 - pos.y); if (d < bd) { bd = d; best = k; } }
    return best;
  };
  const onTiles = (v: Kitchen, f: (it: Item, k: TileKey) => boolean) => Object.keys(v.tiles).filter((k) => f(v.tiles[k], k) && !claimedByOther(k));

  /** Open orders not yet covered by food that is cooking or on a plate. */
  function uncovered(v: Kitchen): RecipeId[] {
    const need = [...v.orders].sort((a, b) => a.until - b.until).map((x) => x.recipe);
    const have: RecipeId[] = [];
    for (const p of Object.values(v.pots)) { const r = recipeOf(p); if (r && potStage(v.cfg, p, v.t).stage !== 'spoiled') have.push(r); }
    for (const it of [...Object.values(v.tiles), ...Object.values(v.held)]) {
      if (it.k === 'dish' && !it.spoiled) { const r = recipeOf(it); if (r) have.push(r); }
    }
    for (const r of have) { const i = need.indexOf(r); if (i >= 0) need.splice(i, 1); }
    return need;
  }
  /** Can this dough still become this recipe? */
  const fits = (it: Item, r: RecipeId) => { const f = fillingsOf(r); return (!it.bean || f.bean) && (!it.sesame || f.sesame); };
  const complete = (it: Item, r: RecipeId) => recipeOf(it) === r;
  /** The filling this kneaded dough still needs for some open order (sesame first). */
  const missing = (it: Item, need: RecipeId[]): Filling | null => {
    const r = need.find((x) => fits(it, x) && !complete(it, x));
    if (!r) return null;
    const f = fillingsOf(r);
    return f.sesame && !it.sesame ? 'sesame' : f.bean && !it.bean ? 'bean' : null;
  };
  const kneadedOnTile = (it: Item) => it.k === 'dough' && !!it.done;

  function decide(v: Kitchen): Goal | null {
    const now = performance.now();
    const G = (tile: TileKey | null, act: 'grab' | 'work' = 'grab'): Goal | null => (tile ? { tile, act, since: now } : null);
    const H = v.held[me];
    const need = uncovered(v);
    const potFree = tilesOf('P').filter((k) => !v.pots[k] && !claimedByOther(k));
    const counters = () => freeOf(v, 'C');
    const potDone = tilesOf('P').filter((k) => v.pots[k] && potStage(v.cfg, v.pots[k], v.t).stage !== 'cooking');
    const potFull = tilesOf('P').filter((k) => v.pots[k]);

    if (H) {
      if (H.id !== lastHeldId) { lastHeldId = H.id; heldSince = now; }
      const stuck = now - heldSince > 20_000;
      if (H.k === 'dish') {
        if (H.spoiled || !recipeOf(H) || stuck || lastHint?.hint === 'notOrdered') return G(nearest(tilesOf('X')));
        return G(nearest(tilesOf('O')));
      }
      if (H.k === 'dirty') return G(nearest(freeOf(v, 'W')) ?? nearest(counters()));
      if (H.k === 'plate') {
        // Take food out of a cooker (ready first, else wait at a cooking one).
        const k = nearest(potDone.filter((x) => !claimedByOther(x))) ?? nearest(potFull.filter((x) => !claimedByOther(x)));
        if (k) { claim(k); return G(k); }
        return G(nearest(tilesOf('L')));
      }
      if (H.k === 'dough' && !H.done) return G(nearest(freeOf(v, 'K')) ?? nearest(counters()));
      if (H.k === 'beans' && !H.done) return G(nearest(freeOf(v, 'M')) ?? nearest(counters()));
      if (H.k === 'beans' || H.k === 'sesame') {
        const fill: Filling = H.k === 'beans' ? 'bean' : 'sesame';
        const spot = onTiles(v, (it) => kneadedOnTile(it) && !it[fill] && need.some((r) => fillingsOf(r)[fill] && fits({ ...it, [fill]: true }, r)));
        if (spot.length) return G(nearest(spot));
        if (fill === 'bean' && !stuck) return G(nearest(counters()) ?? nearest(tilesOf('X'))); // keep mashed beans for later
        return G(nearest(tilesOf('X')));
      }
      // Kneaded dough, maybe with some filling.
      if (need.some((r) => complete(H, r)) && potFree.length) return G(nearest(potFree));
      if (stuck || (!isFood(H) && !need.length)) return G(nearest(tilesOf('X')));
      return G(nearest(counters()) ?? nearest(freeOf(v, 'K')) ?? nearest(tilesOf('X')));
    }

    // ---- empty hands ----
    // Plates: one for every full cooker that nobody holds a plate for.
    const platesHeld = Object.values(v.held).filter((it) => it.k === 'plate').length;
    const soon = potFull.filter((k) => potStage(v.cfg, v.pots[k], v.t).stage !== 'cooking' || potStage(v.cfg, v.pots[k], v.t).leftMs < 5000);
    if (soon.length > platesHeld && v.plates > 0 && !claimedByOther('plate')) { claim('plate'); return G(nearest(tilesOf('L'))); }
    // Out of clean plates: fetch a dirty one for the sink (washing itself is "workable" below).
    const fetchDirty = () => (v.dirty > 0 && freeOf(v, 'W').length && !claimedByOther('dirty') ? (claim('dirty'), G(nearest(tilesOf('R')))) : null);
    if (v.plates === 0) { const d = fetchDirty(); if (d) return d; }
    const dishes = onTiles(v, (it) => it.k === 'dish');
    if (dishes.length) return G(nearest(dishes));
    const food = onTiles(v, (it) => kneadedOnTile(it) && need.some((r) => complete(it, r)));
    if (food.length && potFree.length) return G(nearest(food));
    const workable = onTiles(v, (it, k) => !it.by && workNeed(v.cfg, map.type(k), it) > 0);
    if (workable.length) { const k = nearest(workable)!; claim(k); return G(k, 'work'); }
    const looseBeans = onTiles(v, (it, k) => it.k === 'beans' && !it.done && map.type(k) !== 'M');
    if (looseBeans.length && freeOf(v, 'M').length) return G(nearest(looseBeans));
    // Fillings for kneaded dough waiting on a board or counter.
    const beansAround = Object.values(v.tiles).filter((it) => it.k === 'beans').length + Object.values(v.held).filter((it) => it.k === 'beans').length;
    let beanJobs = 0;
    for (const k of Object.keys(v.tiles)) {
      const it = v.tiles[k];
      if (!kneadedOnTile(it)) continue;
      const f = missing(it, need);
      if (!f) continue;
      const job = `fill:${k}:${f}`;
      if (claimedByOther(job)) { if (f === 'bean') beanJobs++; continue; }
      if (f === 'sesame') { claim(job); return G(nearest(tilesOf('S'))); }
      beanJobs++;
      const mashed = onTiles(v, (b) => b.k === 'beans' && !!b.done);
      if (mashed.length) { claim(job); return G(nearest(mashed)); }
      if (beansAround < beanJobs && freeOf(v, 'M').length) { claim(job); return G(nearest(tilesOf('B'))); }
    }

    // Keep the plates coming back.
    const d = fetchDirty();
    if (d) return d;

    // Start a dough for the orders nobody is making yet.
    if (!need.length) return null;
    const doughs = [...Object.values(v.tiles), ...Object.values(v.held)].filter((it) => it.k === 'dough');
    if (doughs.length < Math.min(need.length, 3) && freeOf(v, 'K').length && !claimedByOther('dough')) { claim('dough'); return G(nearest(tilesOf('D'))); }
    return null;
  }

  // ---- moving and acting ------------------------------------------------------
  const timer = setInterval(() => {
    const now = clock();
    const dt = Math.max(0, Math.min(250, now - lastClock)); // follows the lab speed slider
    lastClock = now;
    const online = o.net.teammates.find((p) => p.id === me)?.connected ?? true;
    if (!online) return; // a "disconnected" bot does nothing
    if (now < 0 || now >= o.kitchenMs) { positions.update(pos, false); return; }
    const v = sync.view(now);
    if (!v) return;
    const pnow = performance.now();
    let moving = false;

    if (workingOn) {
      if (workingAt(v, me) !== workingOn) { workingOn = null; goal = null; }
      positions.update(pos, false);
      return;
    }
    if (goal && pnow - goal.since > 9000) { goal = null; path = []; }
    if (!goal && pnow >= nextThink) {
      goal = decide(v);
      nextThink = pnow + 300;
      if (goal) {
        const [tx, ty] = unkey(goal.tile);
        path = findPath(map, [Math.floor(pos.x), Math.floor(pos.y)], standSpots(mapOf(v), tx, ty)) ?? [];
      }
    }
    if (goal) {
      const speed = (c.moveSpeed * 0.8 * dt) / 1000;
      const next = path[0];
      if (next) {
        const dx = next[0] + 0.5 - pos.x, dy = next[1] + 0.5 - pos.y;
        const d = Math.hypot(dx, dy);
        if (d <= speed) { pos.x = next[0] + 0.5; pos.y = next[1] + 0.5; path.shift(); }
        else { pos.x += (dx / d) * speed; pos.y += (dy / d) * speed; }
        if (d > 0.01) { pos.fx = dx / d; pos.fy = dy / d; }
        moving = true;
      } else {
        // Arrived: face the station and act.
        const [tx, ty] = unkey(goal.tile);
        const dx = tx + 0.5 - pos.x, dy = ty + 0.5 - pos.y;
        const d = Math.hypot(dx, dy) || 1;
        pos.fx = dx / d; pos.fy = dy / d;
        const r = sync.act(goal.act === 'grab' ? { type: 'grab', tile: goal.tile } : { type: 'work', tile: goal.tile });
        lastHint = r.ok ? null : { tile: goal.tile, hint: r.hint ?? 'nothingHere' };
        if (r.ok && goal.act === 'work') workingOn = goal.tile;
        // Waiting by a cooker that is still cooking: try again in a moment.
        if (!r.ok && r.hint === 'notReady') { nextThink = pnow + 400; }
        o.claims.delete(goal.tile);
        goal = null;
      }
    }
    positions.update(pos, moving);
  }, 50);

  return {
    stop() {
      clearInterval(timer);
      stopOpening();
      sync.dispose();
      positions.dispose();
    },
  };
}
