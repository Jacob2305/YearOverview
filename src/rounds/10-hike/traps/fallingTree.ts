// Falling tree: an ordinary tree that falls across the trail on a fixed
// rhythm (the round clock, the same every try, whether anyone is near or not),
// lies there a moment, then stands back up. Only the moment it lands hurts.
// Beat it: watch the rhythm, go right after it lands (or while it lies).
// The tree stands at (x, y). Params: angle (world degrees it falls towards),
// h, periodMs (one full cycle), offsetMs (shifts the cycle, so rows of them
// can be out of step), fallMs, lieMs, riseMs.
import type { TrapDef, TrapType } from './types';
import { clamp01, debugTree, fallRotation, num, treeBox, treeKind, trunk, underTree } from './geom';

const HALF = 20;

/** Where the tree is in its cycle at round time `now`. */
export function cycle(def: TrapDef, now: number) {
  const period = num(def, 'periodMs', 3200);
  const fallMs = num(def, 'fallMs', 300), lieMs = num(def, 'lieMs', 900), riseMs = num(def, 'riseMs', 600);
  const standMs = Math.max(0, period - fallMs - lieMs - riseMs);
  const c = (((now + num(def, 'offsetMs', 0)) % period) + period) % period;
  let p = 0, impact = false;
  if (c < standMs) p = 0;
  else if (c < standMs + fallMs) { const t = (c - standMs) / fallMs; p = t * t; }
  else if (c < standMs + fallMs + lieMs) p = 1;
  else p = 1 - clamp01((c - standMs - fallMs - lieMs) / riseMs);
  const landed = c - standMs - fallMs;
  if (landed >= -60 && landed <= 120) impact = true;
  return { p, impact };
}

export const fallingTree: TrapType = {
  box: (def) => treeBox(def.x, def.y, num(def, 'h', 130)),
  trigger: () => ({ x: 0, y: 0, r: 0 }), // runs on the clock, not on people
  update(def, env) {
    if (!env.me || !cycle(def, env.now).impact) return null;
    return underTree(env.me, def.x, def.y, num(def, 'angle', 0), num(def, 'h', 130), HALF) ? 'squash' : null;
  },
  // Its trunk blocks you while it stands (not while it lies on the path).
  solids: (def, env) => (cycle(def, env.now).p < 0.05 ? [trunk(def.x, def.y)] : []),
  draw(g, def, env, art) {
    art.tree(g, def.x, def.y, { h: num(def, 'h', 130), kind: treeKind(def), angle: fallRotation(num(def, 'angle', 0), cycle(def, env.now).p) });
  },
  debug(g, def) {
    debugTree(g, def.x, def.y, num(def, 'angle', 0), num(def, 'h', 130), HALF);
  },
};
