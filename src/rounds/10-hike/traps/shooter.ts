// Shooter: an ordinary tree that fires acorns. When it can see you (you are
// within `range` and no boulder is in between) and it is loaded, it fires
// reactMs later at where you are then. The acorn flies in a straight line
// at `speed` and drops after `range`; it is stopped by boulders and hurts
// only if it touches you (so out of range is safe).
// Then the tree needs cooldownMs to reload.
// Beat it: show yourself to bait a shot, duck behind a rock or step aside,
// and move on while it reloads.
// Each phone's shooter aims at its own hiker (teammates do not see your acorns).
// The tree stands at (x, y). Params: range, reactMs, cooldownMs, speed,
// acornR, rocks ([[x, y, r], ...], solid cover), h, and optionally
// aimAngle + spread (world degrees): it only watches a lane that wide.
import type { Pt, TrapDef, TrapType } from './types';
import { debugCircle, near, num, segDist, treeKind, trunk } from './geom';

type Rock = [number, number, number];
const rocks = (def: TrapDef) => (Array.isArray(def.rocks) ? (def.rocks as Rock[]) : []);

/** Can the tree see p (inside its lane, no boulder in the way)? */
function canSee(def: TrapDef, p: Pt) {
  if (typeof def.spread === 'number') {
    const deg = (Math.atan2(p.y - def.y, p.x - def.x) * 180) / Math.PI;
    const off = Math.abs(((deg - num(def, 'aimAngle', 270)) % 360 + 540) % 360 - 180);
    if (off > def.spread) return false;
  }
  return !rocks(def).some(([x, y, r]) => segDist({ x, y }, def.x, def.y, p.x, p.y) < r + 2);
}

export const shooter: TrapType = {
  box: (def) => {
    const r = num(def, 'range', 300) + 200;
    return [def.x - r, def.y - r, def.x + r, def.y + r];
  },
  trigger: () => ({ x: 0, y: 0, r: 0 }), // personal, not shared
  update(def, env) {
    const L = env.local;
    const range = num(def, 'range', 300), ar = num(def, 'acornR', 8);
    if (L.cool > 0) L.cool -= env.dt;
    let hit = false;
    // A flying acorn.
    if (L.live) {
      const step = (num(def, 'speed', 420) * env.dt) / 1000;
      L.ax += L.vx * step;
      L.ay += L.vy * step;
      L.went += step;
      const a = { x: L.ax, y: L.ay };
      if (rocks(def).some(([x, y, r]) => near(a, x, y, r + ar))) L.live = 0;
      else if (env.me && near(a, env.me.x, env.me.y, ar + env.me.r * 0.6)) { L.live = 0; hit = true; }
      else if (L.went > range) L.live = 0; // it only carries as far as the tree's range
    }
    if (L.pending > 0) {
      L.pending -= env.dt;
      if (L.pending <= 0) {
        // Fire at where I am now (or straight down if I am gone).
        const tx = env.me ? env.me.x : def.x, ty = env.me ? env.me.y : def.y - range;
        const d = Math.hypot(tx - def.x, ty - def.y) || 1;
        L.live = 1;
        L.vx = (tx - def.x) / d;
        L.vy = (ty - def.y) / d;
        L.ax = def.x + L.vx * 20;
        L.ay = def.y + L.vy * 20;
        L.went = 20; // counted from the tree
        L.shotAt = env.now;
        L.cool = num(def, 'cooldownMs', 1600);
      }
    } else if (env.me && !(L.cool > 0) && near(env.me, def.x, def.y, range) && canSee(def, env.me)) {
      L.pending = num(def, 'reactMs', 350);
    }
    return hit ? 'shot' : null;
  },
  solids: (def) => [trunk(def.x, def.y), ...rocks(def).map(([x, y, r]) => ({ x, y, r }))],
  drawGround(g, def, _env, art) {
    for (const [x, y, r] of rocks(def)) art.rock(g, x, y, r);
  },
  draw(g, def, env, art) {
    const h = num(def, 'h', 130);
    art.tree(g, def.x, def.y, { h, kind: treeKind(def) });
    const L = env.local;
    // A puff of leaves right as it fires.
    const since = env.now - (L.shotAt ?? -1e9);
    if (since >= 0 && since < 180) {
      g.fillStyle = `rgba(255,255,255,${0.8 * (1 - since / 180)})`;
      g.beginPath(); g.arc(def.x + (L.vx ?? 0) * 26, -def.y - h * 0.35 - (L.vy ?? 0) * 26, 10 + since / 12, 0, Math.PI * 2); g.fill();
    }
    if (!L.live) return;
    // The acorn, with a little shadow under it so you can see where it is.
    const ar = num(def, 'acornR', 8);
    const x = L.ax, y = -L.ay;
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.ellipse(x, y + 8, ar, ar * 0.45, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = art.colors.ink;
    g.beginPath(); g.ellipse(x, y - 10, ar + 2, ar * 1.25 + 2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#b8742a';
    g.beginPath(); g.ellipse(x, y - 9, ar, ar * 1.2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6b4520';
    g.beginPath(); g.ellipse(x, y - 9 - ar * 0.8, ar + 1, ar * 0.55, 0, 0, Math.PI * 2); g.fill();
  },
  sortY: (def) => def.y,
  debug(g, def, env) {
    debugCircle(g, def.x, def.y, num(def, 'range', 300), (env.local.cool ?? 0) > 0 ? 'rgba(80,255,80,0.8)' : 'rgba(255,60,60,0.9)');
    if (env.local.live) debugCircle(g, env.local.ax, env.local.ay, num(def, 'acornR', 8));
  },
  clear: (def) => rocks(def).map(([x, y, r]) => ({ x, y, r: r + 14 })),
};
