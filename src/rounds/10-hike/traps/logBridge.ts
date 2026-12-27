// Log bridge: the only way over the stream is one log. One hiker on it is
// fine. With two or more on it for wakeMs, it rolls and everyone on it falls
// in. It looks like a plain log the whole time.
// Beat it: cross one at a time.
// The bridge goes from (x, y) straight up to (x, y + length).
// Params: length, w (half width that counts as "on it"), wakeMs, rollMs,
// riverW (how far the water reaches left and right).
// Each phone decides from what it sees, so with lag it can be a bit early or late.
import type { Pt, TrapDef, TrapType } from './types';
import { debugRect, num } from './geom';

const onBridge = (def: TrapDef, p: Pt) =>
  p.y >= def.y && p.y <= def.y + num(def, 'length', 200) && Math.abs(p.x - def.x) <= num(def, 'w', 30);

export const logBridge: TrapType = {
  box: (def) => [def.x - num(def, 'riverW', 420), def.y - 40, def.x + num(def, 'riverW', 420), def.y + num(def, 'length', 200) + 40],
  trigger: () => ({ x: 0, y: 0, r: 0 }),
  update(def, env) {
    const L = env.local;
    const rollMs = num(def, 'rollMs', 700);
    if (L.roll) {
      L.roll += env.dt;
      if (L.roll > rollMs + 1200) { L.roll = 0; L.awake = 0; }
      return L.roll < rollMs && env.me && onBridge(def, env.me) ? 'splash' : null;
    }
    let n = env.me && onBridge(def, env.me) ? 1 : 0;
    for (const o of env.others) if (onBridge(def, o)) n++;
    L.awake = n >= 2 ? (L.awake ?? 0) + env.dt : 0;
    if (L.awake >= num(def, 'wakeMs', 500)) L.roll = 1;
    return null;
  },
  drawGround(g, def, env, art) {
    const len = num(def, 'length', 200), rw = num(def, 'riverW', 420);
    const top = -(def.y + len), bottom = -def.y;
    // The stream: a wavy blue band right across (over the cliffs too).
    const wave = (x: number) => Math.sin(x / 37) * 7;
    g.fillStyle = art.colors.cliff;
    g.beginPath();
    g.moveTo(def.x - rw, bottom + 6);
    for (let x = -rw; x <= rw; x += 20) g.lineTo(def.x + x, bottom + 6 + wave(x));
    g.lineTo(def.x + rw, top + 14);
    for (let x = rw; x >= -rw; x -= 20) g.lineTo(def.x + x, top + 14 + wave(x + 50));
    g.closePath();
    g.fill();
    g.fillStyle = art.colors.water;
    g.beginPath();
    g.moveTo(def.x - rw, bottom);
    for (let x = -rw; x <= rw; x += 20) g.lineTo(def.x + x, bottom + wave(x));
    g.lineTo(def.x + rw, top + 22);
    for (let x = rw; x >= -rw; x -= 20) g.lineTo(def.x + x, top + 22 + wave(x + 50));
    g.closePath();
    g.fill();
    // Little moving ripples.
    g.strokeStyle = art.colors.waterLight;
    g.lineWidth = 3;
    g.lineCap = 'round';
    const drift = (env.now / 25) % 80;
    for (let row = 0; row < 3; row++) {
      const y = bottom - (len - 30) * (row + 0.5) / 3;
      for (let x = -rw + ((drift + row * 30) % 80); x < rw - 30; x += 80) {
        g.beginPath(); g.moveTo(def.x + x, y); g.lineTo(def.x + x + 22, y); g.stroke();
      }
    }
    g.lineCap = 'butt';
    // The log (rolls sideways for a moment when it wakes up).
    const L = env.local;
    const rollMs = num(def, 'rollMs', 700);
    const rollP = L.roll ? Math.min(1, L.roll / rollMs) : 0;
    const shift = Math.sin(rollP * Math.PI) * 22;
    const w = num(def, 'w', 30) * 0.85;
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(def.x - w + shift + 4, top - 6, w * 2, len + 24);
    g.fillStyle = art.colors.ink;
    g.fillRect(def.x - w - 2 + shift, top - 12, w * 2 + 4, len + 24);
    g.fillStyle = art.colors.wood;
    g.fillRect(def.x - w + shift, top - 10, w * 2, len + 20);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(def.x - w + 3 + shift, top - 10, 5, len + 20);
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 2;
    const off = (rollP * 60) % 18;
    for (let y = top; y < bottom; y += 18) {
      g.beginPath();
      g.moveTo(def.x - w + 4 + shift, y + off);
      g.lineTo(def.x + w - 4 + shift, y + off + 5);
      g.stroke();
    }
  },
  debug(g, def) {
    const w = num(def, 'w', 30);
    debugRect(g, def.x - w, def.y, def.x + w, def.y + num(def, 'length', 200));
  },
  clear: (def) => {
    const rw = num(def, 'riverW', 420), len = num(def, 'length', 200);
    const out = [];
    for (let x = -rw; x <= rw; x += 80) out.push({ x: def.x + x, y: def.y + len / 2, r: len / 2 + 30 });
    return out;
  },
};
