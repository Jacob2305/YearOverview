// Fake rest stop: log seats, campfire, flag and shade tree, drawn exactly
// like the real rest stops (art.restStop). Walk up to the seats (anyone on
// the team, into the trigger circle) and, after delayMs, its shade tree
// falls flat across the whole rest stop, squashing anyone sitting there.
// Then it lies there until it resets (content.onceResetMs), so everyone sees what got
// them.
// Beat it: walk past. The real Rest stop 2 is just ahead.
// The rest stop centre is at (x, y). The shade tree stands at
// (x + treeDx, y + treeDy) and falls towards world angle `angle` (0 = right).
// These come from content.restStopTree, so the tree is in the same spot as
// at the real rest stops. Params: h, delayMs, fallMs, text, triggerRadius.
import type { TrapDef, TrapType } from './types';
import { debugTree, fall, num, str, underTree } from './geom';

const HALF = 42; // half thickness of the squash zone: the tree is big and covers the seats

const tree = (def: TrapDef) => ({
  x: def.x + num(def, 'treeDx', -115), y: def.y + num(def, 'treeDy', 10), h: num(def, 'h', 190), angle: num(def, 'angle', 0),
});
const fallOf = (def: TrapDef, e: number | null) => fall(e == null ? null : e - num(def, 'delayMs', 100), num(def, 'fallMs', 260));

export const fakeRestStop: TrapType = {
  box: (def) => {
    const t = tree(def);
    return [Math.min(def.x, t.x) - t.h - 60, Math.min(def.y, t.y) - t.h - 60, Math.max(def.x, t.x) + t.h + 60, Math.max(def.y, t.y) + t.h + 60];
  },
  trigger: (def) => ({ x: def.triggerX ?? def.x, y: def.triggerY ?? def.y, r: def.triggerRadius ?? 75 }),
  update(def, env) {
    if (!env.me || env.e == null) return null;
    const t = tree(def);
    return fallOf(def, env.e).impact && underTree(env.me, t.x, t.y, t.angle, t.h, HALF) ? 'restTree' : null;
  },
  draw(g, def, env, art) {
    art.restStop(g, def.x, def.y, str(def, 'text', 'Rest stop'), false, env.now, fallOf(def, env.e).p);
  },
  sortY: (def) => def.y + 1,
  debug(g, def) {
    const t = tree(def);
    debugTree(g, t.x, t.y, t.angle, t.h, HALF);
  },
  clear: (def) => [{ x: def.x, y: def.y, r: 130 }, { x: tree(def).x, y: tree(def).y, r: 60 }],
};
