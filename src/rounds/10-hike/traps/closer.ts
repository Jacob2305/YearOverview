// Closer: two ordinary trees beside a narrow neck. When anyone reaches the
// trigger spot, they step into the neck after delayMs, crushing anyone in it,
// and block it for closedMs (walking into the closed neck also kills you).
// Then they step back. Once, until it resets (content.onceResetMs). While shut they block the neck.
// Use it on a dead-end branch: it closes behind whoever goes in.
// Beat it: learn which way is a dead end, or get through the neck in time.
// The neck is the rectangle (x, y) to (x2, y2). Trees stand at (ax, ay) and
// (bx, by). Params: delayMs, moveMs, closedMs, h, triggerX/Y/Radius.
import type { TrapDef, TrapType } from './types';
import { debugRect, inRect, num, treeKind } from './geom';

const neckCentre = (def: TrapDef) => ({ x: (def.x + num(def, 'x2', def.x)) / 2, y: (def.y + num(def, 'y2', def.y)) / 2 });

function amount(def: TrapDef, e: number | null) {
  if (e == null) return 0;
  const t = e - num(def, 'delayMs', 300);
  const move = num(def, 'moveMs', 250), closed = num(def, 'closedMs', 5000);
  if (t < 0) return 0;
  if (t < move) return t / move;
  if (t < move + closed) return 1;
  return Math.max(0, 1 - (t - move - closed) / move);
}

export const closer: TrapType = {
  box: (def) => {
    const xs = [def.x, num(def, 'x2', def.x), num(def, 'ax', def.x), num(def, 'bx', def.x)];
    const ys = [def.y, num(def, 'y2', def.y), num(def, 'ay', def.y), num(def, 'by', def.y)];
    return [Math.min(...xs) - 80, Math.min(...ys) - 40, Math.max(...xs) + 80, Math.max(...ys) + 160];
  },
  trigger: (def) => ({ x: def.triggerX ?? def.x, y: def.triggerY ?? def.y, r: def.triggerRadius ?? 60 }),
  update(def, env) {
    if (!env.me) return null;
    const a = amount(def, env.e);
    if (a < 0.85) return null;
    return inRect(env.me, def.x, def.y, num(def, 'x2', def.x), num(def, 'y2', def.y)) ? 'squash' : null;
  },
  solids(def, env) {
    if (amount(def, env.e) < 0.85) return [];
    // The two trees standing in the neck: a wall from one side of it to the other.
    const x0 = Math.min(def.x, num(def, 'x2', def.x)), x1 = Math.max(def.x, num(def, 'x2', def.x));
    const y0 = Math.min(def.y, num(def, 'y2', def.y)), y1 = Math.max(def.y, num(def, 'y2', def.y));
    const c = neckCentre(def);
    return x1 - x0 < y1 - y0 ? [{ x: c.x, y: y0 - 20, x2: c.x, y2: y1 + 20, r: (x1 - x0) / 2 }] : [{ x: x0 - 20, y: c.y, x2: x1 + 20, y2: c.y, r: (y1 - y0) / 2 }];
  },
  draw(g, def, env, art) {
    const a = amount(def, env.e);
    const cx = (def.x + num(def, 'x2', def.x)) / 2, cy = (def.y + num(def, 'y2', def.y)) / 2;
    const h = num(def, 'h', 130);
    for (const [k, px, py] of [['a', num(def, 'ax', def.x - 80), num(def, 'ay', cy)], ['b', num(def, 'bx', def.x + 80), num(def, 'by', cy)]] as const) {
      const side = px < cx ? -1 : 1;
      const tx = cx + side * 14;
      art.tree(g, px + (tx - px) * a, py + (cy - py) * a, { h, kind: treeKind(def, k === 'a' ? 1 : 2) });
    }
  },
  debug(g, def) {
    debugRect(g, def.x, def.y, num(def, 'x2', def.x), num(def, 'y2', def.y));
  },
  clear: (def) => [{ x: num(def, 'ax', def.x), y: num(def, 'ay', def.y), r: 50 }, { x: num(def, 'bx', def.x), y: num(def, 'by', def.y), r: 50 }],
};
