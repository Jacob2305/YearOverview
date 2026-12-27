// Pistol: an ordinary tree beside the path with a pistol hidden in it. It
// shoots a straight line of bullets ACROSS the path.
// Its trigger circle is on the path just BEFORE that line of fire. Step into
// the trigger and the pistol pops out of the leaves (popMs), then fires a
// burst of bullets along the line (from aimMs, one every gapMs, for burstMs).
// Anyone a bullet touches is hit. Then it slides back in, and
// content.rearmMs later it is ready again (re-arming, shared by the team:
// each go is a shared key t-<attempt>-<trap>-<k>, like the swinger).
// Keep walking forward after you set it off and you walk into the bullets.
// Beat it: step onto the trigger, step straight back, let the burst fly past
// in front of you, then walk through while it reloads. Walk in again after
// it is ready and it fires again.
// The tree stands at (x, y) and shoots towards world angle `angle` (0 right,
// 180 left) along the line through its trunk. Params: length (how far the
// bullets fly), speed (units per second), bulletR, aimMs, burstMs, gapMs,
// popMs, h, triggerX/Y/Radius.
import type { TrapDef, TrapType } from './types';
import { clamp01, debugCircle, num, segDist, treeKind, trunk } from './geom';

const k = (def: TrapDef) => {
  const a = (num(def, 'angle', 180) * Math.PI) / 180;
  const length = num(def, 'length', 160), speed = num(def, 'speed', 900);
  const burst = num(def, 'burstMs', 800), gap = num(def, 'gapMs', 100);
  return {
    dx: Math.cos(a), dy: Math.sin(a), length, speed, flyMs: (length / speed) * 1000,
    bulletR: num(def, 'bulletR', 7), aim: num(def, 'aimMs', 300), burst, gap,
    count: Math.max(1, Math.floor(burst / gap) + 1), // bullets in one burst
    pop: num(def, 'popMs', 250), h: num(def, 'h', 130),
  };
};

/** When the last bullet has flown its whole way (ms after the go started). */
function shotsOverMs(def: TrapDef) {
  const p = k(def);
  return p.aim + (p.count - 1) * p.gap + p.flyMs;
}

/** Where bullet i is at e ms into the go (distance from the tree), or null when it is not flying. */
function bulletD(def: TrapDef, e: number, i: number) {
  const p = k(def);
  const s = e - p.aim - i * p.gap;
  if (s < 0 || s > p.flyMs) return null;
  return 18 + (s / 1000) * p.speed; // starts at the muzzle, just out of the leaves
}

/** How far out the pistol is: 0 hidden .. 1 out. */
function outness(def: TrapDef, e: number | null) {
  if (e == null) return 0;
  const p = k(def), over = shotsOverMs(def);
  if (e < p.pop) return e / p.pop;
  if (e < over) return 1;
  return 1 - clamp01((e - over) / p.pop);
}

export const pistol: TrapType = {
  box: (def) => {
    const p = k(def), ex = def.x + p.dx * p.length, ey = def.y + p.dy * p.length;
    const tx = def.triggerX ?? def.x, ty = def.triggerY ?? def.y;
    return [Math.min(def.x, ex, tx) - 80, Math.min(def.y, ey, ty) - 80, Math.max(def.x, ex, tx) + 80, Math.max(def.y, ey, ty) + p.h + 80];
  },
  trigger: (def) => ({ x: def.triggerX ?? def.x, y: def.triggerY ?? def.y - 60, r: def.triggerRadius ?? 35 }),
  goMs: (def) => shotsOverMs(def) + k(def).pop,
  update(def, env) {
    if (!env.me || env.e == null) return null;
    const p = k(def);
    for (let i = 0; i < p.count; i++) {
      const d = bulletD(def, env.e, i);
      if (d == null) continue;
      // Check the stretch it flew this step too, so a fast bullet cannot skip over you.
      const back = Math.min(d - 18, (env.dt / 1000) * p.speed);
      const ax = def.x + p.dx * (d - back), ay = def.y + p.dy * (d - back);
      const bx = def.x + p.dx * d, by = def.y + p.dy * d;
      if (segDist(env.me, ax, ay, bx, by) <= p.bulletR + env.me.r * 0.8) return 'bang';
    }
    return null;
  },
  solids: (def) => [trunk(def.x, def.y)],
  draw(g, def, env, art) {
    const p = k(def);
    art.tree(g, def.x, def.y, { h: p.h, kind: treeKind(def) });
    const out = outness(def, env.e);
    if (out <= 0 || env.e == null) return;
    const lift = p.h * 0.3; // the pistol sits a bit up the tree
    // The pistol.
    const ang = Math.atan2(p.dy, p.dx);
    g.save();
    g.translate(def.x + p.dx * 8, -(def.y + lift + p.dy * 8));
    g.rotate(-ang); // canvas y is flipped
    const len = 32 * out;
    g.fillStyle = '#2d3238';
    g.strokeStyle = art.colors.ink;
    g.lineWidth = 2;
    g.fillRect(0, -6, len, 11); // barrel
    g.strokeRect(0, -6, len, 11);
    if (out > 0.6) {
      g.fillRect(2, 4, 10, 13); // grip
      g.strokeRect(2, 4, 10, 13);
      g.fillStyle = '#8a939c';
      g.fillRect(4, -4, len - 8, 3); // a shine on the barrel
    }
    g.restore();
    // The bullets: a bright streak with a shadow on the ground under each,
    // so you can see exactly which line they fly along.
    for (let i = 0; i < p.count; i++) {
      const d = bulletD(def, env.e, i);
      if (d == null) continue;
      const bx = def.x + p.dx * d, by = def.y + p.dy * d;
      const tail = Math.min(d - 18, 34);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.beginPath(); g.ellipse(bx, -by, p.bulletR + 2, (p.bulletR + 2) * 0.45, 0, 0, Math.PI * 2); g.fill();
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(255, 196, 40, 0.9)';
      g.lineWidth = p.bulletR * 2;
      g.beginPath(); g.moveTo(bx - p.dx * tail, -(by + lift * 0.6) + p.dy * tail); g.lineTo(bx, -(by + lift * 0.6)); g.stroke();
      g.strokeStyle = '#fffbe6';
      g.lineWidth = p.bulletR;
      g.beginPath(); g.moveTo(bx - p.dx * tail * 0.5, -(by + lift * 0.6) + p.dy * tail * 0.5); g.lineTo(bx, -(by + lift * 0.6)); g.stroke();
      g.lineCap = 'butt';
    }
    // Muzzle flash on each shot.
    const sinceShot = env.e - p.aim;
    if (sinceShot >= 0 && sinceShot < p.burst + 80 && sinceShot % p.gap < 60) {
      g.fillStyle = 'rgba(255, 240, 160, 0.95)';
      g.beginPath(); g.arc(def.x + p.dx * 42, -(def.y + lift + p.dy * 42), 9, 0, Math.PI * 2); g.fill();
    }
  },
  sortY: (def) => def.y,
  debug(g, def, env) {
    const p = k(def);
    // The line of fire (red), the trigger circle is drawn by the Lab.
    g.strokeStyle = env.e != null && env.e < shotsOverMs(def) ? 'rgba(255,60,60,0.9)' : 'rgba(255,60,60,0.4)';
    g.lineWidth = (p.bulletR + 10) * 2;
    g.globalAlpha = 0.3;
    g.beginPath(); g.moveTo(def.x, -def.y); g.lineTo(def.x + p.dx * p.length, -(def.y + p.dy * p.length)); g.stroke();
    g.globalAlpha = 1;
    if (env.e != null) {
      for (let i = 0; i < p.count; i++) {
        const d = bulletD(def, env.e, i);
        if (d != null) debugCircle(g, def.x + p.dx * d, def.y + p.dy * d, p.bulletR);
      }
    }
  },
};
