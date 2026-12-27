// Roots: patches of dug-up ground beside a tree. On a fixed rhythm (the round
// clock, the same every try, whether anyone is near or not) thorny roots
// shoot up out of each patch, stay up for upMs, and sink back.
// Beat it: stand back, watch the pattern, and follow right behind the wave.
// The tree stands at (x, y) (it does nothing itself). patches: a list of
// [x, y, r, offsetMs]. Params: periodMs, upMs, h.
import type { TrapDef, TrapType } from './types';
import { debugCircle, loopTime, near, num, treeKind, trunk } from './geom';

type Patch = [number, number, number, number];
const patches = (def: TrapDef) => (Array.isArray(def.patches) ? (def.patches as Patch[]) : []);

/** 0 = down; while up, how long ago it popped (ms). */
function upFor(def: TrapDef, p: Patch, now: number): number | null {
  const c = loopTime(now, num(def, 'periodMs', 2400), p[3]);
  return c < num(def, 'upMs', 900) ? c : null;
}

export const roots: TrapType = {
  box: (def) => {
    const ps = patches(def);
    const xs = [def.x, ...ps.map((p) => p[0])], ys = [def.y, ...ps.map((p) => p[1])];
    return [Math.min(...xs) - 160, Math.min(...ys) - 80, Math.max(...xs) + 160, Math.max(...ys) + 160];
  },
  trigger: () => ({ x: 0, y: 0, r: 0 }), // runs on the clock
  update(def, env) {
    if (!env.me) return null;
    for (const p of patches(def)) if (upFor(def, p, env.now) != null && near(env.me, p[0], p[1], p[2])) return 'spike';
    return null;
  },
  solids: (def) => [trunk(def.x, def.y)],
  drawGround(g, def, env, art) {
    for (const p of patches(def)) {
      const [x, y, r] = p;
      // The patch: churned earth with cracks (always there).
      g.fillStyle = '#a8794a';
      g.beginPath(); g.ellipse(x, -y, r, r * 0.8, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8f6238';
      g.beginPath(); g.ellipse(x, -y + 3, r * 0.75, r * 0.55, 0, 0, Math.PI * 2); g.fill();
      const up = upFor(def, p, env.now);
      if (up == null) {
        g.strokeStyle = 'rgba(60,35,15,0.6)';
        g.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
          const a = i * 1.3;
          g.beginPath(); g.moveTo(x + Math.cos(a) * 4, -y + Math.sin(a) * 3); g.lineTo(x + Math.cos(a) * r * 0.6, -y + Math.sin(a) * r * 0.45); g.stroke();
        }
        continue;
      }
      // Spikes shoot up fast, then sink back at the end.
      const upMs = num(def, 'upMs', 900);
      const grow = Math.min(1, up / 90, (upMs - up) / 120 + 0.15);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + 0.3;
        const sx = x + Math.cos(a) * r * 0.55, sy = -y + Math.sin(a) * r * 0.4;
        const hh = (22 + (i % 3) * 8) * grow;
        g.fillStyle = art.colors.ink;
        g.beginPath(); g.moveTo(sx - 7, sy + 1); g.lineTo(sx, sy - hh - 2); g.lineTo(sx + 7, sy + 1); g.fill();
        g.fillStyle = i % 2 ? '#7a4a24' : '#94602f';
        g.beginPath(); g.moveTo(sx - 5, sy); g.lineTo(sx, sy - hh); g.lineTo(sx + 5, sy); g.fill();
      }
    }
  },
  draw(g, def, _env, art) {
    art.tree(g, def.x, def.y, { h: num(def, 'h', 130), kind: treeKind(def) });
  },
  debug(g, def, env) {
    for (const p of patches(def)) debugCircle(g, p[0], p[1], p[2], upFor(def, p, env.now) != null ? 'rgba(255,60,60,0.95)' : 'rgba(80,255,80,0.8)');
  },
  clear: (def) => patches(def).map((p) => ({ x: p[0], y: p[1], r: p[2] + 20 })),
};
