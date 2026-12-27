// Swinger: an ordinary tree beside the path. When anyone comes near, after
// delayMs a long branch swings out across the path, waits a moment, and
// swings back (two hits). It is ready again content.rearmMs later.
// Beat it: bait it, step back, wait for BOTH swings, then go.
// The tree stands at (x, y). The branch rests pointing at world angle
// `rest` (0 right, 90 up, 180 left, 270 down) and swings by `sweep` degrees
// (+ = anticlockwise). Params: len (branch length), h, delayMs, swingMs,
// holdMs, triggerX/Y/Radius.
import type { TrapDef, TrapType } from './types';
import { clamp01, num, segDist, treeBox, treeKind, trunk } from './geom';

const HALF = 16; // how thick the branch is for hitting
const t = (def: TrapDef) => ({
  delay: num(def, 'delayMs', 250), swing: num(def, 'swingMs', 450), hold: num(def, 'holdMs', 350),
});

/** Branch angle in degrees at e ms after it was set off, and whether it is out. */
function arm(def: TrapDef, e: number | null) {
  const rest = num(def, 'rest', 90), sweep = num(def, 'sweep', 100);
  if (e == null) return { deg: rest, out: false };
  const k = t(def);
  let p = 0;
  const s = e - k.delay;
  if (s < 0) p = 0;
  else if (s < k.swing) p = easeInOut(s / k.swing);
  else if (s < k.swing + k.hold) p = 1;
  else if (s < 2 * k.swing + k.hold) p = 1 - easeInOut((s - k.swing - k.hold) / k.swing);
  return { deg: rest + sweep * p, out: p > 0.02 };
}
const easeInOut = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x); };

function tip(def: TrapDef, deg: number) {
  const a = (deg * Math.PI) / 180, len = num(def, 'len', 150);
  return { x: def.x + Math.cos(a) * len, y: def.y + Math.sin(a) * len };
}

export const swinger: TrapType = {
  box: (def) => treeBox(def.x, def.y, Math.max(num(def, 'len', 150), num(def, 'h', 130))),
  trigger: (def) => ({ x: def.triggerX ?? def.x, y: def.triggerY ?? def.y, r: def.triggerRadius ?? 60 }),
  goMs: (def) => { const k = t(def); return k.delay + 2 * k.swing + k.hold; },
  update(def, env) {
    if (!env.me) return null;
    const a = arm(def, env.e);
    if (!a.out) return null;
    const p = tip(def, a.deg);
    return segDist(env.me, def.x, def.y, p.x, p.y) <= HALF + env.me.r * 0.5 ? 'whack' : null;
  },
  solids: (def) => [trunk(def.x, def.y)],
  draw(g, def, env, art) {
    const a = arm(def, env.e);
    art.tree(g, def.x, def.y, { h: num(def, 'h', 130), kind: treeKind(def) });
    if (!a.out) return;
    // The branch: a brown limb with a leafy end, drawn over the tree.
    const p = tip(def, a.deg);
    const by = def.y + 24; // it comes out of the trunk a little above the ground
    g.lineCap = 'round';
    g.strokeStyle = art.colors.ink;
    g.lineWidth = 15;
    g.beginPath(); g.moveTo(def.x, -by); g.lineTo(p.x, -p.y); g.stroke();
    g.strokeStyle = art.colors.trunk;
    g.lineWidth = 10;
    g.beginPath(); g.moveTo(def.x, -by); g.lineTo(p.x, -p.y); g.stroke();
    g.lineCap = 'butt';
    g.fillStyle = '#5fb52e';
    g.strokeStyle = art.colors.ink;
    g.lineWidth = 2;
    for (const [dx, dy, r] of [[0, 0, 15], [-9, 8, 10], [10, 7, 10]]) {
      g.beginPath(); g.arc(p.x + dx, -p.y - dy, r, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  },
  sortY: (def) => def.y - 1,
  debug(g, def, env) {
    const rest = num(def, 'rest', 90), sweep = num(def, 'sweep', 100), len = num(def, 'len', 150);
    g.strokeStyle = 'rgba(255,60,60,0.8)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(def.x, -def.y);
    // Canvas angles go the other way round (y is flipped).
    g.arc(def.x, -def.y, len, (-rest * Math.PI) / 180, (-(rest + sweep) * Math.PI) / 180, sweep > 0);
    g.closePath();
    g.stroke();
    const a = arm(def, env.e);
    if (a.out) {
      const p = tip(def, a.deg);
      g.lineWidth = HALF * 2;
      g.strokeStyle = 'rgba(255,60,60,0.4)';
      g.beginPath(); g.moveTo(def.x, -def.y); g.lineTo(p.x, -p.y); g.stroke();
    }
  },
};
