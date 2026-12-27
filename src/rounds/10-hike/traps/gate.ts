// Gate: a wooden gate across the path, with a pressure plate before it and
// another one after it. The gate is open while any living hiker of the team
// stands on a plate, and for holdMs after the last one steps off (so one
// hiker alone can still step off and run through). It slams shut on anyone
// standing in it. An ordinary tree beside the first plate slaps down across
// that plate when someone has stood on it for plateMaxMs (then stands up
// again).
// Beat it: one hiker holds the plate (not too long!), the others run through;
// the last one uses the hold time, or a teammate holds the second plate.
// Each phone works the gate out from where it sees the team.
// The gate goes from (x, y) to (x2, y2). Plates at (px, py) and (qx, qy),
// radius plateR. The tree at (treeX, treeY) falls towards world angle `angle`.
// Params: holdMs, moveMs, plateMaxMs, h, fallMs, lieMs, riseMs.
import type { Pt, TrapDef, TrapEnv, TrapType } from './types';
import { debugCircle, debugTree, fallRotation, near, num, segDist, treeKind, trunk, underTree } from './geom';

const HALF = 26; // squash zone of the tree
const plates = (def: TrapDef) => [
  { x: num(def, 'px', def.x), y: num(def, 'py', def.y - 120) },
  { x: num(def, 'qx', def.x), y: num(def, 'qy', def.y + 120) },
];
const tree = (def: TrapDef) => ({ x: num(def, 'treeX', def.x - 90), y: num(def, 'treeY', def.y - 120), h: num(def, 'h', 130), angle: num(def, 'angle', 0) });

/** Who is standing on plate i (as this phone sees it). */
function onPlate(def: TrapDef, env: TrapEnv, i: number): boolean {
  const p = plates(def)[i], r = num(def, 'plateR', 28);
  const people: Pt[] = env.me ? [env.me, ...env.others] : env.others;
  return people.some((h) => near(h, p.x, p.y, r));
}

/** 0 = shut, 1 = wide open. Bots read this too. */
export function gateOpenness(local: Record<string, number>): number {
  return local.open ?? 0;
}

/** Slap tree: how far it has fallen (0..1) and whether it is hitting right now. */
function slap(def: TrapDef, L: Record<string, number>, now: number) {
  if (!L.slapAt) return { p: 0, impact: false, done: false };
  const t = now - L.slapAt;
  const fallMs = num(def, 'fallMs', 260), lie = num(def, 'lieMs', 1000), rise = num(def, 'riseMs', 500);
  let p = 1;
  if (t < fallMs) p = (t / fallMs) ** 2;
  else if (t > fallMs + lie) p = Math.max(0, 1 - (t - fallMs - lie) / rise);
  return { p, impact: t >= fallMs - 60 && t <= fallMs + 120, done: t > fallMs + lie + rise };
}

export const gate: TrapType = {
  box: (def) => {
    const pl = plates(def), t = tree(def);
    const xs = [def.x, num(def, 'x2', def.x), pl[0].x, pl[1].x, t.x], ys = [def.y, num(def, 'y2', def.y), pl[0].y, pl[1].y, t.y];
    return [Math.min(...xs) - t.h - 40, Math.min(...ys) - t.h - 40, Math.max(...xs) + t.h + 40, Math.max(...ys) + t.h + 40];
  },
  trigger: () => ({ x: 0, y: 0, r: 0 }), // it watches the plates instead
  update(def, env) {
    const L = env.local;
    const now = env.now;
    const pressed = onPlate(def, env, 0) || onPlate(def, env, 1);
    if (pressed) L.lastOn = now;
    const wantOpen = L.lastOn != null && now - L.lastOn <= num(def, 'holdMs', 2500);
    const was = L.open ?? 0;
    const step = env.dt / num(def, 'moveMs', 220);
    L.open = wantOpen ? Math.min(1, was + step) : Math.max(0, was - step);
    let kill: 'squash' | null = null;
    // Slammed shut on someone standing in the gateway.
    if (was > 0 && L.open === 0 && env.me && segDist(env.me, def.x, def.y, num(def, 'x2', def.x), num(def, 'y2', def.y)) < 10 + env.me.r * 0.6) kill = 'squash';

    // The slap tree by the first plate: counts how long the plate is held.
    const s = slap(def, L, now);
    if (s.done) { L.slapAt = 0; L.held = 0; }
    if (!L.slapAt) {
      L.held = onPlate(def, env, 0) ? (L.held ?? 0) + env.dt : 0;
      if (L.held >= num(def, 'plateMaxMs', 3000)) L.slapAt = now;
    } else if (s.impact && env.me) {
      const t = tree(def);
      if (underTree(env.me, t.x, t.y, t.angle, t.h, HALF)) kill = 'squash';
    }
    return kill;
  },
  solids(def, env) {
    const out = [];
    if ((env.local.open ?? 0) < 0.6) out.push({ x: def.x, y: def.y, x2: num(def, 'x2', def.x), y2: num(def, 'y2', def.y), r: 8 });
    if (!env.local.slapAt) { const t = tree(def); out.push(trunk(t.x, t.y)); }
    return out;
  },
  drawGround(g, def, env, art) {
    const r = num(def, 'plateR', 28);
    plates(def).forEach((p, i) => {
      const down = onPlate(def, env, i);
      g.fillStyle = art.colors.ink;
      g.fillRect(p.x - r - 2, -p.y - r - 2 + 4, r * 2 + 4, r * 2 + 4);
      g.fillStyle = down ? '#8c8f87' : art.colors.stone;
      g.fillRect(p.x - r, -p.y - r + (down ? 4 : 0), r * 2, r * 2);
      g.strokeStyle = 'rgba(0,0,0,0.3)';
      g.lineWidth = 2;
      g.strokeRect(p.x - r + 6, -p.y - r + 6 + (down ? 4 : 0), r * 2 - 12, r * 2 - 12);
    });
  },
  draw(g, def, env, art) {
    const x2 = num(def, 'x2', def.x), y2 = num(def, 'y2', def.y);
    const open = env.local.open ?? 0;
    // Two doors that slide into the posts.
    const mx = (def.x + x2) / 2, my = (def.y + y2) / 2;
    const reach = 1 - open;
    g.lineCap = 'round';
    for (const [ax, ay] of [[def.x, def.y], [x2, y2]]) {
      const ex = ax + (mx - ax) * reach, ey = ay + (my - ay) * reach;
      for (const [lift, w, col] of [[0, 14, art.colors.ink], [0, 9, art.colors.wood], [22, 14, art.colors.ink], [22, 9, art.colors.wood]] as const) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath(); g.moveTo(ax, -ay - 10 - lift); g.lineTo(ex, -ey - 10 - lift); g.stroke();
      }
    }
    g.lineCap = 'butt';
    for (const [ax, ay] of [[def.x, def.y], [x2, y2]]) {
      g.fillStyle = art.colors.ink;
      g.fillRect(ax - 8, -ay - 50, 16, 52);
      g.fillStyle = art.colors.trunk;
      g.fillRect(ax - 5, -ay - 47, 10, 47);
    }
    // The slap tree.
    const t = tree(def);
    art.tree(g, t.x, t.y, { h: t.h, kind: treeKind(def), angle: fallRotation(t.angle, slap(def, env.local, env.now).p) });
  },
  sortY: (def) => Math.min(def.y, num(def, 'y2', def.y)),
  debug(g, def, env) {
    const r = num(def, 'plateR', 28);
    plates(def).forEach((p) => debugCircle(g, p.x, p.y, r, 'rgba(80,160,255,0.9)'));
    const t = tree(def);
    debugTree(g, t.x, t.y, t.angle, t.h, HALF);
    g.strokeStyle = (env.local.open ?? 0) > 0.5 ? 'rgba(80,255,80,0.9)' : 'rgba(255,60,60,0.9)';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(def.x, -def.y); g.lineTo(num(def, 'x2', def.x), -num(def, 'y2', def.y)); g.stroke();
  },
  clear: (def) => plates(def).map((p) => ({ ...p, r: 40 })),
};
