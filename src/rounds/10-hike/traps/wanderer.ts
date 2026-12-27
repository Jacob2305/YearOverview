// Wanderer: an ordinary tree standing in an open room. When the team walks
// in, after delayMs it pulls its roots up and waddles round a fixed loop of
// points, forever (its resetMs is 0; timed from when it was set off, so every
// phone sees the same thing). Touching it gets you bonked.
// Beat it: watch its loop and slip round behind it.
// It stands at the first point of `path` ([[x, y], ...], a closed loop).
// Params: path, speed (units per second), r (bump radius), h, delayMs,
// triggerX/Y/Radius.
import type { TrapDef, TrapType } from './types';
import { debugCircle, near, num, treeKind, trunk } from './geom';

type P2 = [number, number];
const loop = (def: TrapDef): P2[] => (Array.isArray(def.path) && def.path.length ? (def.path as P2[]) : [[def.x, def.y]]);

/** Where the tree is at e ms after it was set off (null = not yet). */
function pos(def: TrapDef, e: number | null) {
  const pts = loop(def);
  const start = { x: pts[0][0], y: pts[0][1], walking: false };
  if (e == null || pts.length < 2) return start;
  const t = e - num(def, 'delayMs', 400);
  if (t < 0) return start;
  let d = (t / 1000) * num(def, 'speed', 100);
  const lens = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  d %= total;
  for (let i = 0; i < pts.length; i++) {
    if (d <= lens[i]) {
      const p = pts[i], q = pts[(i + 1) % pts.length], f = d / (lens[i] || 1);
      return { x: p[0] + (q[0] - p[0]) * f, y: p[1] + (q[1] - p[1]) * f, walking: true };
    }
    d -= lens[i];
  }
  return { x: pts[0][0], y: pts[0][1], walking: true };
}

export const wanderer: TrapType = {
  box: (def) => {
    const pts = loop(def), h = num(def, 'h', 130);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return [Math.min(...xs) - h, Math.min(...ys) - h, Math.max(...xs) + h, Math.max(...ys) + h];
  },
  trigger: (def) => ({ x: def.triggerX ?? def.x, y: def.triggerY ?? def.y, r: def.triggerRadius ?? 70 }),
  update(def, env) {
    if (!env.me) return null;
    const p = pos(def, env.e);
    return p.walking && near(env.me, p.x, p.y, num(def, 'r', 26) + env.me.r * 0.6) ? 'bonk' : null;
  },
  solids: (def, env) => { const p = pos(def, env.e); return p.walking ? [] : [trunk(p.x, p.y)]; },
  draw(g, def, env, art) {
    const p = pos(def, env.e);
    if (!p.walking) {
      art.tree(g, p.x, p.y, { h: num(def, 'h', 130), kind: treeKind(def) });
      return;
    }
    // Waddle: a little hop and a rock from side to side.
    const t = (env.e ?? 0) / 1000;
    const hop = Math.abs(Math.sin(t * 9)) * 7;
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.beginPath(); g.ellipse(p.x, -p.y, 26, 9, 0, 0, Math.PI * 2); g.fill();
    art.tree(g, p.x, p.y + hop, { h: num(def, 'h', 130), kind: treeKind(def), angle: Math.sin(t * 9) * 0.12 });
  },
  sortY: (def) => loop(def)[0][1],
  debug(g, def, env) {
    const pts = loop(def);
    g.strokeStyle = 'rgba(255,60,60,0.6)';
    g.setLineDash([6, 6]);
    g.lineWidth = 2;
    g.beginPath();
    pts.forEach((q, i) => (i ? g.lineTo(q[0], -q[1]) : g.moveTo(q[0], -q[1])));
    g.closePath();
    g.stroke();
    g.setLineDash([]);
    const p = pos(def, env.e);
    debugCircle(g, p.x, p.y, num(def, 'r', 26));
  },
};
