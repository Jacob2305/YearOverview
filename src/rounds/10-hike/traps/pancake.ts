// Pancake: an ordinary tree that punishes anyone who gives it a wide berth.
// Walk straight past it, close by, and nothing happens. Swing wide round it
// (into the trigger circle on the far side) and after delayMs it hops over
// there and flattens itself on that spot like a pancake, squashing anyone
// under it. It lies flat for lieMs, pops back up, hops home, and
// content.rearmMs later it is ready again.
// Beat it: do NOT swing wide. Walk right past the tree.
// The tree stands at (x, y) and lands on (landX, landY). Params: r (how big
// the pancake is), delayMs, hopMs, lieMs, h, triggerX/Y/Radius (default: the
// landing spot).
import type { TrapDef, TrapType } from './types';
import { clamp01, debugCircle, near, num, treeKind, trunk } from './geom';

const k = (def: TrapDef) => ({
  lx: num(def, 'landX', def.x + 100), ly: num(def, 'landY', def.y), r: num(def, 'r', 44),
  delay: num(def, 'delayMs', 100), hop: num(def, 'hopMs', 350), lie: num(def, 'lieMs', 900), h: num(def, 'h', 130),
});

/** Where the tree is and how it looks at e ms after it was set off. */
function pose(def: TrapDef, e: number | null) {
  const p = k(def);
  const home = { x: def.x, y: def.y, lift: 0, flat: 0, home: true };
  if (e == null) return home;
  let s = e - p.delay;
  if (s < 0) return home;
  const arc = (f: number) => Math.sin(f * Math.PI) * 60;
  if (s < p.hop) { const f = s / p.hop; return { x: def.x + (p.lx - def.x) * f, y: def.y + (p.ly - def.y) * f, lift: arc(f), flat: 0, home: false }; }
  s -= p.hop;
  // Flattens fast, then lies flat.
  if (s < p.lie) return { x: p.lx, y: p.ly, lift: 0, flat: clamp01(s / 70), home: false };
  s -= p.lie;
  if (s < p.hop) { const f = s / p.hop; return { x: p.lx + (def.x - p.lx) * f, y: p.ly + (def.y - p.ly) * f, lift: arc(f), flat: 0, home: false }; }
  return home;
}

export const pancake: TrapType = {
  box: (def) => {
    const p = k(def);
    return [Math.min(def.x, p.lx) - p.h - 40, Math.min(def.y, p.ly) - p.h - 40, Math.max(def.x, p.lx) + p.h + 40, Math.max(def.y, p.ly) + p.h + 60];
  },
  trigger: (def) => ({ x: def.triggerX ?? k(def).lx, y: def.triggerY ?? k(def).ly, r: def.triggerRadius ?? 40 }),
  goMs: (def) => { const p = k(def); return p.delay + 2 * p.hop + p.lie; },
  update(def, env) {
    if (!env.me || env.e == null) return null;
    const p = k(def);
    const landed = env.e - p.delay - p.hop;
    return landed >= -40 && landed <= 120 && near(env.me, p.lx, p.ly, p.r) ? 'pancake' : null;
  },
  solids: (def, env) => (pose(def, env.e).home ? [trunk(def.x, def.y)] : []),
  draw(g, def, env, art) {
    const p = k(def), q = pose(def, env.e);
    if (q.lift > 0) {
      g.fillStyle = 'rgba(30, 50, 20, 0.22)';
      g.beginPath(); g.ellipse(q.x, -q.y, 26, 10, 0, 0, Math.PI * 2); g.fill();
    }
    if (q.flat <= 0) {
      art.tree(g, q.x, q.y + q.lift, { h: p.h, kind: treeKind(def) });
      return;
    }
    // Flattened: the same tree squashed wide and low.
    g.save();
    g.translate(q.x, -q.y);
    g.scale(1 + 1.1 * q.flat, 1 - 0.82 * q.flat);
    g.translate(-q.x, q.y);
    art.tree(g, q.x, q.y, { h: p.h, kind: treeKind(def) });
    g.restore();
  },
  sortY: (def) => def.y,
  debug(g, def) {
    const p = k(def);
    debugCircle(g, p.lx, p.ly, p.r);
  },
  clear: (def) => [{ x: k(def).lx, y: k(def).ly, r: k(def).r + 10 }],
};
