// Pit: a patch of trail that looks like every other patch of trail. Stand on
// it for fallMs and you drop through. Often placed where a lying sign points.
// Beat it: remember where the graves are and walk around it. (Use at most one or two.)
// The pit is the rectangle (x, y) to (x2, y2). Params: x2, y2, fallMs.
import type { TrapType } from './types';
import { debugRect, inRect, num } from './geom';

export const pit: TrapType = {
  box: (def) => [Math.min(def.x, num(def, 'x2', def.x)), Math.min(def.y, num(def, 'y2', def.y)), Math.max(def.x, num(def, 'x2', def.x)), Math.max(def.y, num(def, 'y2', def.y))],
  trigger: () => ({ x: 0, y: 0, r: 0 }),
  update(def, env) {
    if (!env.me) return null;
    const on = inRect(env.me, def.x, def.y, num(def, 'x2', def.x), num(def, 'y2', def.y));
    env.local.on = on ? (env.local.on ?? 0) + env.dt : 0;
    return env.local.on >= num(def, 'fallMs', 120) ? 'fall' : null;
  },
  debug(g, def) {
    debugRect(g, def.x, def.y, num(def, 'x2', def.x), num(def, 'y2', def.y));
  },
  clear: () => [],
};
