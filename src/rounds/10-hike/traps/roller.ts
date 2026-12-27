// Roller: a short uphill staircase. Step onto its bottom and, after delayMs,
// a big log comes rolling down the whole stairs. It is ready again
// content.rearmMs after it has rolled past.
// Beat it: start up, turn back down, let the log pass, then climb.
// The stairs go straight up from (x, y) to (x, y + length), half width w.
// Params: length, w, delayMs, rollSpeed (units per second), steps,
// triggerX/Y/Radius (default: the bottom step).
import type { TrapDef, TrapType } from './types';
import { debugRect, num } from './geom';

const LOG_R = 18; // half thickness of the log

const k = (def: TrapDef) => {
  const length = num(def, 'length', 260);
  const rollMs = (length / num(def, 'rollSpeed', 320)) * 1000;
  return { length, w: num(def, 'w', 48), delay: num(def, 'delayMs', 500), rollMs };
};

/** Where the log is (world y of its middle), or null when there is none. */
function logY(def: TrapDef, e: number | null): number | null {
  if (e == null) return null;
  const p = k(def);
  const s = e - p.delay;
  if (s < 0 || s > p.rollMs + 250) return null;
  return def.y + p.length + LOG_R - (s / p.rollMs) * (p.length + LOG_R * 2);
}

export const roller: TrapType = {
  box: (def) => { const p = k(def); return [def.x - p.w - 80, def.y - 80, def.x + p.w + 80, def.y + p.length + 120]; },
  trigger: (def) => ({ x: def.triggerX ?? def.x, y: def.triggerY ?? def.y + 20, r: def.triggerRadius ?? 45 }),
  goMs: (def) => { const p = k(def); return p.delay + p.rollMs + 250; }, // + the log fading out at the bottom
  update(def, env) {
    if (!env.me) return null;
    const y = logY(def, env.e);
    if (y == null) return null;
    const p = k(def);
    // Only on the stairs (it falls off the bottom).
    if (env.me.y < def.y - 6 || env.me.y > def.y + p.length + 10 || Math.abs(env.me.x - def.x) > p.w) return null;
    return Math.abs(env.me.y - y) <= LOG_R + env.me.r * 0.6 ? 'roll' : null;
  },
  drawGround(g, def, _env, art) {
    const p = k(def);
    const steps = Math.max(2, Math.round(num(def, 'steps', p.length / 30)));
    const top = -(def.y + p.length), bottom = -def.y;
    g.fillStyle = art.colors.stone;
    g.fillRect(def.x - p.w, top, p.w * 2, p.length);
    for (let i = 0; i < steps; i++) {
      const y0 = bottom - (p.length * i) / steps;
      const h = p.length / steps;
      // Each step: a light top and a darker front edge.
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(def.x - p.w, y0 - 6, p.w * 2, 6);
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(def.x - p.w, y0 - h, p.w * 2, 4);
    }
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 3;
    g.strokeRect(def.x - p.w, top, p.w * 2, p.length);
  },
  draw(g, def, env, art) {
    const y = logY(def, env.e);
    if (y == null) return;
    const p = k(def);
    const len = p.w * 2 + 16;
    const fade = Math.max(0, Math.min(1, (y - def.y + LOG_R * 2) / (LOG_R * 2)));
    g.save();
    g.globalAlpha = fade;
    g.translate(def.x, -y);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.fillRect(-len / 2 + 4, LOG_R - 4, len, 8);
    g.fillStyle = art.colors.ink;
    g.fillRect(-len / 2 - 2, -LOG_R - 2, len + 4, LOG_R * 2 + 4);
    g.fillStyle = art.colors.wood;
    g.fillRect(-len / 2, -LOG_R, len, LOG_R * 2);
    // Bark lines that turn as it rolls.
    const turn = ((env.e ?? 0) / 40) % 12;
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 2;
    for (let i = -LOG_R + turn; i < LOG_R; i += 12) { g.beginPath(); g.moveTo(-len / 2, i); g.lineTo(len / 2, i); g.stroke(); }
    // Round cut ends.
    for (const sx of [-1, 1]) {
      g.fillStyle = '#e8c48a';
      g.beginPath(); g.ellipse(sx * len / 2, 0, 7, LOG_R, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = art.colors.ink;
      g.stroke();
    }
    g.restore();
  },
  sortY: (def) => def.y,
  debug(g, def, env) {
    const p = k(def);
    debugRect(g, def.x - p.w, def.y, def.x + p.w, def.y + p.length, 'rgba(255,200,60,0.8)');
    const y = logY(def, env.e);
    if (y != null) debugRect(g, def.x - p.w, y - LOG_R, def.x + p.w, y + LOG_R);
  },
  clear: (def) => [{ x: def.x, y: def.y + k(def).length / 2, r: k(def).length / 2 + 20 }],
};
