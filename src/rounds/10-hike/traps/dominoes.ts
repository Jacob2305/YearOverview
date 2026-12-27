// Dominoes: a row of ordinary trees. When anyone reaches the trigger spot,
// the first one falls, then the next, and the next... the wave chases you.
// Once, until it resets (content.onceResetMs). Beat it: run ahead of it, together, without stopping.
// The first tree is at (x, y); each next one is (stepX, stepY) further.
// Params: count, stepX, stepY, angle (world degrees they fall towards), h,
// delayMs (before the first), gapMs (between trees), fallMs.
import type { TrapDef, TrapType } from './types';
import { debugTree, fall, fallRotation, num, treeKind, underTree } from './geom';

const HALF = 20;

function row(def: TrapDef) {
  return {
    count: num(def, 'count', 6),
    sx: num(def, 'stepX', 0),
    sy: num(def, 'stepY', 85),
    gap: num(def, 'gapMs', 520),
    delay: num(def, 'delayMs', 200),
    fallMs: num(def, 'fallMs', 300),
    h: num(def, 'h', 140),
    angle: num(def, 'angle', 180),
  };
}

export const dominoes: TrapType = {
  box: (def) => {
    const r = row(def);
    const ex = def.x + r.sx * (r.count - 1), ey = def.y + r.sy * (r.count - 1);
    return [Math.min(def.x, ex) - r.h - 40, Math.min(def.y, ey) - r.h - 40, Math.max(def.x, ex) + r.h + 40, Math.max(def.y, ey) + r.h + 40];
  },
  trigger: (def) => ({ x: def.triggerX ?? def.x, y: def.triggerY ?? def.y, r: def.triggerRadius ?? 80 }),
  update(def, env) {
    if (!env.me || env.e == null) return null;
    const r = row(def);
    for (let i = 0; i < r.count; i++) {
      const f = fall(env.e - r.delay - i * r.gap, r.fallMs);
      if (f.impact && underTree(env.me, def.x + i * r.sx, def.y + i * r.sy, r.angle, r.h, HALF)) return 'squash';
    }
    return null;
  },
  draw(g, def, env, art) {
    const r = row(def);
    const order = [...Array(r.count).keys()].sort((a, b) => (def.y + b * r.sy) - (def.y + a * r.sy));
    for (const i of order) {
      const f = fall(env.e == null ? null : env.e - r.delay - i * r.gap, r.fallMs);
      art.tree(g, def.x + i * r.sx, def.y + i * r.sy, { h: r.h, kind: treeKind(def, i), angle: fallRotation(r.angle, f.p) });
    }
  },
  sortY: (def) => {
    const r = row(def);
    return Math.max(def.y, def.y + r.sy * (r.count - 1)) + 40;
  },
  debug(g, def) {
    const r = row(def);
    for (let i = 0; i < r.count; i++) debugTree(g, def.x + i * r.sx, def.y + i * r.sy, r.angle, r.h, HALF);
  },
  clear: (def) => {
    const r = row(def);
    return Array.from({ length: r.count }, (_, i) => ({ x: def.x + i * r.sx, y: def.y + i * r.sy, r: 50 }));
  },
};
