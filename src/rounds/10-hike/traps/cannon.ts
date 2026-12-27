// Cannon tree: an ordinary tree that gets SHOT OUT, crown first, like a
// cannonball, straight along a line (down a corridor, across a room). It
// flies `length` units at `speed`, squashing anyone it touches, then is gone.
// A new tree grows back in the same spot (growMs), and content.rearmMs
// later it can be shot again.
// Two ways to set it off:
//   - proximity (default): when anyone walks into the trigger circle,
//     after delayMs (shared by the team, like the swinger);
//   - on the round clock: give periodMs (+ offsetMs) and it fires on that
//     rhythm whether anyone is near or not.
// Beat it: step into the trigger, step back OUT of its flight line, let it
// fly past, then go while the new one is still growing.
// The tree stands at (x, y) and flies towards world angle `angle`
// (0 right, 90 up, 180 left, 270 down). Params: length, speed (units per
// second), r (how wide it hits), delayMs, growMs, periodMs, offsetMs, h,
// triggerX/Y/Radius.
import type { TrapDef, TrapEnv, TrapType } from './types';
import { clamp01, debugCircle, loopTime, num, segDist, treeKind, trunk } from './geom';

const k = (def: TrapDef) => {
  const length = num(def, 'length', 600), speed = num(def, 'speed', 600);
  const a = (num(def, 'angle', 180) * Math.PI) / 180;
  return {
    length, speed, flyMs: (length / speed) * 1000, dx: Math.cos(a), dy: Math.sin(a),
    r: num(def, 'r', 40), delay: num(def, 'delayMs', 300), grow: num(def, 'growMs', 1100), h: num(def, 'h', 130),
    period: num(def, 'periodMs', 0),
  };
};

/** ms since this go started (null = never). Clock mode uses the round clock. */
function goE(def: TrapDef, env: TrapEnv): number | null {
  const p = k(def);
  if (p.period > 0) return loopTime(env.now, p.period, num(def, 'offsetMs', 0));
  return env.e;
}

/** Where the flying tree is now (its middle, on the ground), or null when it is not flying. */
function flying(def: TrapDef, e: number | null) {
  if (e == null) return null;
  const p = k(def);
  const s = e - p.delay;
  if (s < 0 || s > p.flyMs) return null;
  const d = (s / 1000) * p.speed;
  return { x: def.x + p.dx * d, y: def.y + p.dy * d, s };
}

/** How grown the tree in the launch spot is: 1 = full (waiting), 0 = just shot away. */
function standing(def: TrapDef, e: number | null) {
  if (e == null) return 1;
  const p = k(def);
  const s = e - p.delay;
  if (s < 0) return 1;
  if (s < p.flyMs) return 0;
  return clamp01((s - p.flyMs) / p.grow);
}

export const cannon: TrapType = {
  box: (def) => {
    const p = k(def), ex = def.x + p.dx * p.length, ey = def.y + p.dy * p.length;
    return [Math.min(def.x, ex) - p.h - 60, Math.min(def.y, ey) - p.h - 60, Math.max(def.x, ex) + p.h + 60, Math.max(def.y, ey) + p.h + 60];
  },
  trigger: (def) => (k(def).period > 0 ? { x: 0, y: 0, r: 0 } : { x: def.triggerX ?? def.x, y: def.triggerY ?? def.y, r: def.triggerRadius ?? 50 }),
  // Clock mode has no "go" to re-arm (goMs 0 = a once trap, never used then: trigger radius is 0).
  goMs: (def) => { const p = k(def); return p.period > 0 ? 0 : p.delay + p.flyMs + p.grow; },
  update(def, env) {
    if (!env.me) return null;
    const f = flying(def, goE(def, env));
    if (!f) return null;
    const p = k(def);
    // Check the stretch it flew this step too, so a fast tree cannot skip over you.
    const back = Math.min(f.s / 1000, env.dt / 1000) * p.speed;
    return segDist(env.me, f.x - p.dx * back, f.y - p.dy * back, f.x, f.y) <= p.r + env.me.r * 0.6 ? 'cannon' : null;
  },
  solids: (def, env) => (standing(def, goE(def, env)) > 0.6 ? [trunk(def.x, def.y)] : []),
  drawGround(g, def, env) {
    // A dirt patch where the new tree is growing back.
    const s = standing(def, goE(def, env));
    if (s >= 1) return;
    g.fillStyle = 'rgba(120, 82, 46, 0.5)';
    g.beginPath(); g.ellipse(def.x, -def.y, 26, 12, 0, 0, Math.PI * 2); g.fill();
  },
  draw(g, def, env, art) {
    const e = goE(def, env), p = k(def);
    const s = standing(def, e);
    if (s > 0) art.tree(g, def.x, def.y, { h: p.h * Math.max(0.05, s), kind: treeKind(def) });
    const f = flying(def, e);
    if (!f) return;
    // Its shadow on the ground, then the tree itself, crown first, a bit up in the air, wobbling.
    g.fillStyle = 'rgba(30, 50, 20, 0.25)';
    g.beginPath(); g.ellipse(f.x, -f.y, p.h * 0.45, 14, Math.atan2(-p.dy, p.dx), 0, Math.PI * 2); g.fill();
    const lift = 26;
    const bx = f.x - p.dx * p.h * 0.5, by = f.y - p.dy * p.h * 0.5 + lift;
    const ang = (Math.PI / 2 - Math.atan2(p.dy, p.dx)) + Math.sin(f.s / 40) * 0.12;
    art.tree(g, bx, by, { h: p.h, kind: treeKind(def, 1), angle: ang });
  },
  sortY: (def) => def.y,
  debug(g, def, env) {
    const p = k(def);
    g.strokeStyle = 'rgba(255,60,60,0.6)';
    g.lineWidth = p.r * 2;
    g.globalAlpha = 0.25;
    g.beginPath(); g.moveTo(def.x, -def.y); g.lineTo(def.x + p.dx * p.length, -(def.y + p.dy * p.length)); g.stroke();
    g.globalAlpha = 1;
    const f = flying(def, goE(def, env));
    if (f) debugCircle(g, f.x, f.y, p.r);
  },
  clear: (def) => [{ x: def.x, y: def.y, r: 60 }],
};
