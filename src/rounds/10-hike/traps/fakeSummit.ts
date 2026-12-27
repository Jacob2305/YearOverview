// Fake flag: a red summit flag, drawn exactly like the real one, with an
// ordinary tree beside it. Reach for the flag and, after delayMs, the tree
// slaps down across it. Once, until it resets (content.onceResetMs).
// Beat it: leave it alone. The real flag is just past it, up a small side path.
// The flag stands at (x, y); the tree at (treeX, treeY) falls towards world
// angle `angle` (0 right, 90 up, 180 left, 270 down). Params: h, delayMs,
// fallMs, triggerX/Y/Radius.
import type { TrapDef, TrapType } from './types';
import { debugTree, fall, fallRotation, num, treeKind, trunk, underTree } from './geom';

const HALF = 30;
const tree = (def: TrapDef) => ({ x: num(def, 'treeX', def.x - 80), y: num(def, 'treeY', def.y), h: num(def, 'h', 170), angle: num(def, 'angle', 0) });

export const fakeSummit: TrapType = {
  box: (def) => {
    const t = tree(def);
    return [Math.min(def.x, t.x) - t.h - 40, Math.min(def.y, t.y) - t.h - 40, Math.max(def.x, t.x) + t.h + 40, Math.max(def.y, t.y) + t.h + 40];
  },
  trigger: (def) => ({ x: def.triggerX ?? def.x, y: def.triggerY ?? def.y, r: def.triggerRadius ?? 70 }),
  update(def, env) {
    if (!env.me || env.e == null) return null;
    const t = tree(def);
    const f = fall(env.e - num(def, 'delayMs', 150), num(def, 'fallMs', 240));
    return f.impact && underTree(env.me, t.x, t.y, t.angle, t.h, HALF) ? 'squash' : null;
  },
  solids: (def, env) => {
    const t = tree(def);
    return env.e == null || env.e < num(def, 'delayMs', 150) ? [trunk(t.x, t.y)] : [];
  },
  draw(g, def, env, art) {
    art.flag(g, def.x, def.y, env.now);
    const t = tree(def);
    const f = fall(env.e == null ? null : env.e - num(def, 'delayMs', 150), num(def, 'fallMs', 240));
    art.tree(g, t.x, t.y, { h: t.h, kind: treeKind(def), angle: fallRotation(t.angle, f.p) });
  },
  sortY: (def) => Math.min(def.y, tree(def).y),
  debug(g, def) {
    const t = tree(def);
    debugTree(g, t.x, t.y, t.angle, t.h, HALF);
  },
  clear: (def) => [{ x: def.x, y: def.y, r: 90 }],
};
