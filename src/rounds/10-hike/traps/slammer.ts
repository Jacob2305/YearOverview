// Slammer: an ordinary tree. Come within its trigger circle and, after a
// fixed short delay (no shake, no sign), it slams flat in one direction.
// It lies there for lieMs (you can walk over it), stands back up in riseMs,
// and content.rearmMs later it is ready to slam again (for the next teammate).
// While it stands, its trunk blocks you like a wall.
// Beat it: learn where it is. Bait it (step in, step back out of its fall
// line), then walk over it while it lies there.
// The trigger does not have to be next to the tree: put it on the "wide"
// side of a room and the tree punishes anyone who gives it a wide berth.
// The tree stands at (x, y). Params: angle (world degrees it falls towards:
// 0 right, 90 up, 180 left, 270 down), h (height = how far it reaches),
// delayMs, fallMs, lieMs, riseMs, triggerX/triggerY/triggerRadius.
import type { TrapDef, TrapType } from './types';
import { clamp01, debugTree, fall, fallRotation, num, treeBox, treeKind, trunk, underTree } from './geom';

const HALF = 22; // half thickness of the squash zone (small = in the player's favour)

const k = (def: TrapDef) => ({
  delay: num(def, 'delayMs', 150), fall: num(def, 'fallMs', 240), lie: num(def, 'lieMs', 1500), rise: num(def, 'riseMs', 500),
});

/** How far over the tree is (0 standing .. 1 flat) at e ms after it was set off. */
function tilt(def: TrapDef, e: number | null) {
  if (e == null) return 0;
  const p = k(def);
  const s = e - p.delay;
  if (s < p.fall) return fall(s, p.fall).p;
  if (s < p.fall + p.lie) return 1;
  return 1 - clamp01((s - p.fall - p.lie) / p.rise); // standing back up (harmless)
}

export const slammer: TrapType = {
  box: (def) => treeBox(def.x, def.y, num(def, 'h', 130)),
  trigger: (def) => ({ x: def.triggerX ?? def.x, y: def.triggerY ?? def.y, r: def.triggerRadius ?? 80 }),
  goMs: (def) => { const p = k(def); return p.delay + p.fall + p.lie + p.rise; },
  update(def, env) {
    if (!env.me || env.e == null) return null;
    const f = fall(env.e - k(def).delay, k(def).fall);
    return f.impact && underTree(env.me, def.x, def.y, num(def, 'angle', 0), num(def, 'h', 130), HALF) ? 'squash' : null;
  },
  // Its trunk blocks you while it stands (not while it is down).
  solids: (def, env) => (tilt(def, env.e) < 0.05 && (env.e == null || env.e < k(def).delay || env.e > k(def).delay + k(def).fall) ? [trunk(def.x, def.y)] : []),
  draw(g, def, env, art) {
    art.tree(g, def.x, def.y, { h: num(def, 'h', 130), kind: treeKind(def), angle: fallRotation(num(def, 'angle', 0), tilt(def, env.e)) });
  },
  debug(g, def) {
    debugTree(g, def.x, def.y, num(def, 'angle', 0), num(def, 'h', 130), HALF);
  },
};
