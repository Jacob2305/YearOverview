// Drawing the whole garden on one canvas: background, plots, trees, needs,
// teammate badges and particles. No game rules here: it draws TreeViews.
import type { VolunteerDayContent } from '../content';
import type { Plot, Tool, TreeView } from '../logic/types';
import { makeRng } from '../../../ui/rng';
import { drawIcon, NEED_ICON, TOOL_ICON } from './icons';
import { canopyOf, drawStump, drawTree, FRUIT_SPOTS, type Mood } from './tree';

const INK = '#3b2a20';

export interface Layout { W: number; H: number; S: number; gap: number; x0: number; y0: number; cols: number; rows: number }

export function makeLayout(W: number, H: number, cols: number, rows: number): Layout {
  const gap = Math.max(3, Math.round(Math.min(W, H) * 0.012));
  const S = Math.floor(Math.min((W - gap * (cols + 1)) / cols, (H - gap * (rows + 1)) / rows));
  const x0 = Math.round((W - (S * cols + gap * (cols - 1))) / 2);
  const y0 = Math.round((H - (S * rows + gap * (rows - 1))) / 2);
  return { W, H, S, gap, x0, y0, cols, rows };
}

export const plotOrigin = (L: Layout, i: number) => ({ x: L.x0 + (i % L.cols) * (L.S + L.gap), y: L.y0 + Math.floor(i / L.cols) * (L.S + L.gap) });

export function plotAt(L: Layout, px: number, py: number): number {
  const col = Math.floor((px - L.x0 + L.gap / 2) / (L.S + L.gap));
  const row = Math.floor((py - L.y0 + L.gap / 2) / (L.S + L.gap));
  if (col < 0 || row < 0 || col >= L.cols || row >= L.rows) return -1;
  return row * L.cols + col;
}

/** Grass, flowers and the soil squares: drawn once per size. */
export function renderBackground(L: Layout, dpr: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.round(L.W * dpr);
  cv.height = Math.round(L.H * dpr);
  const ctx = cv.getContext('2d')!;
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#8fd46a';
  ctx.fillRect(0, 0, L.W, L.H);
  const rng = makeRng('garden-bg');
  for (let k = 0; k < 140; k++) {
    const x = rng.next() * L.W, y = rng.next() * L.H;
    ctx.strokeStyle = rng.next() < 0.5 ? '#6fbf4f' : '#a5e07a';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y - 5); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 6); ctx.stroke();
  }
  for (let k = 0; k < 18; k++) {
    const x = rng.next() * L.W, y = rng.next() * L.H;
    ctx.fillStyle = ['#fff6a8', '#ffffff', '#ffb3c7'][k % 3];
    for (let p = 0; p < 5; p++) { ctx.beginPath(); ctx.arc(x + Math.cos(p * 1.26) * 3, y + Math.sin(p * 1.26) * 3, 2.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#f2a900';
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < L.cols * L.rows; i++) {
    const { x, y } = plotOrigin(L, i);
    ctx.beginPath();
    ctx.roundRect(x, y + 2, L.S, L.S, L.S * 0.16);
    ctx.fillStyle = 'rgba(40,25,10,0.35)';
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x, y, L.S, L.S, L.S * 0.16);
    ctx.fillStyle = '#a8703f';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Soil grains
    for (let k = 0; k < 14; k++) {
      ctx.fillStyle = k % 2 ? '#8e5a30' : '#c08756';
      ctx.beginPath();
      ctx.arc(x + 6 + rng.next() * (L.S - 12), y + 6 + rng.next() * (L.S - 12), 1.3 + rng.next(), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return cv;
}

/** Per-plot effects that only this phone knows about (times from performance.now()). */
export interface LocalFx { wrongAt: number; okAt: number }

export interface PlayerLook { color: string; symbol: string; initial: string }

export interface Particle {
  kind: 'fruit' | 'plus' | 'spark' | 'dirt' | 'mist';
  x: number; y: number; vx: number; vy: number; floor: number;
  born: number; life: number; color?: string;
}

export interface DrawInput {
  ctx: CanvasRenderingContext2D;
  L: Layout;
  bg: HTMLCanvasElement;
  c: VolunteerDayContent;
  views: TreeView[];
  plots: Plot[];
  now: number; // garden ms
  perf: number; // performance.now()
  fx: LocalFx[];
  me: string;
  player: (id: string) => PlayerLook | null;
  particles: Particle[];
  active: boolean;
  tool: Tool;
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, frac: number, warn: boolean, w: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = w;
  ctx.strokeStyle = 'rgba(59,42,32,0.25)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, frac)));
  ctx.strokeStyle = warn ? '#e8202a' : frac > 0.5 ? '#2fae4a' : '#f29a00';
  ctx.lineWidth = warn ? w * 1.35 : w;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function bubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, warn: boolean) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = warn ? '#ffe0e0' : '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function moodOf(v: TreeView, now: number, c: VolunteerDayContent, wrongRecently: boolean): Mood {
  if (wrongRecently) return 'annoyed';
  if (v.status === 'fruiting' || v.status === 'finished') return 'joy';
  if (v.req) return v.req.deadline - now <= c.warnMs ? 'panic' : 'needy';
  if (v.weed) return v.weed.killAt - now <= c.warnMs + 1000 ? 'panic' : 'annoyed';
  return 'happy';
}

export function drawGarden(d: DrawInput) {
  const { ctx, L, c, now, perf } = d;
  const S = L.S;
  const tSec = perf / 1000;
  ctx.clearRect(0, 0, L.W, L.H);
  ctx.drawImage(d.bg, 0, 0, L.W, L.H);

  for (let i = 0; i < d.views.length; i++) {
    const v = d.views[i];
    const p = d.plots[i];
    const o = plotOrigin(L, i);
    const cx = o.x + S / 2, cy = o.y + S / 2;
    const fx = d.fx[i];
    const wrongAge = perf - fx.wrongAt;
    const wrongRecently = wrongAge < 600;
    const reqLeft = v.req ? v.req.deadline - now : Infinity;
    const weedLeft = v.weed ? v.weed.killAt - now : Infinity;
    const warn = reqLeft <= c.warnMs || weedLeft <= c.warnMs;

    // Red flash on the plot edge in the last seconds.
    if (warn && Math.floor(tSec * 6) % 2 === 0) {
      ctx.beginPath();
      ctx.roundRect(o.x - 1, o.y - 1, S + 2, S + 2, S * 0.17);
      ctx.fillStyle = 'rgba(232,32,42,0.35)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#e8202a';
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx, cy);
    // The whole plot shakes in the last seconds; a wrong tool shakes the tree's head.
    if (warn) ctx.translate(Math.sin(tSec * 45 + i) * S * 0.025, 0);

    if (v.status === 'empty') {
      if (d.active) {
        // A faint seed + "+" says "plant here".
        ctx.globalAlpha = d.tool === 'seed' ? 0.85 : 0.35;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.roundRect(-S * 0.34, -S * 0.34, S * 0.68, S * 0.68, S * 0.12);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fff3d6';
        ctx.stroke();
        ctx.setLineDash([]);
        drawIcon(ctx, 'seed', 0, 0, S * 0.36);
        ctx.globalAlpha = 1;
      }
    } else if (v.status === 'stump') {
      drawStump(ctx, S, Math.min(1, (v.emptyAt - now) / 600));
    } else {
      // Weeds sit beside the tree (behind it), growing taller as time runs out.
      if (v.weed) {
        const g = 0.75 + 0.45 * Math.min(1, (now - v.weed.at) / c.weedKillMs);
        drawIcon(ctx, 'weed', -S * 0.36, -S * 0.04, S * 0.3 * g);
        drawIcon(ctx, 'weed', S * 0.34, S * 0.22, S * 0.32 * g);
      }
      ctx.save();
      if (wrongRecently) ctx.rotate(Math.sin(wrongAge / 35) * 0.12 * (1 - wrongAge / 600));
      const okAge = perf - fx.okAt;
      if (okAge < 300) { const k = 1 + 0.12 * Math.sin((okAge / 300) * Math.PI); ctx.scale(k, k); }
      const flyAngle = tSec * 3 + i;
      const look: [number, number] = v.req?.kind === 'fly' ? [Math.cos(flyAngle), Math.sin(flyAngle)] : v.req ? [0.7, -0.7] : v.weed ? [0, 1] : [0, 0];
      drawTree(ctx, S, {
        stage: v.stage, growth: v.growth, mood: moodOf(v, now, c, wrongRecently),
        fruit: v.status === 'fruiting' ? v.fruitLeft : 0, sway: tSec + i * 0.37, look,
      });
      ctx.restore();

      const cp = canopyOf(v.stage, v.growth, S);
      if (v.req?.kind === 'swarm') {
        // The swarm covers the tree.
        drawIcon(ctx, 'swarm', cp.x, cp.y, Math.max(S * 0.5, cp.r * 2.3), tSec);
      }
      if (v.req?.kind === 'fly') {
        const R = Math.max(S * 0.24, cp.r * 1.1);
        drawIcon(ctx, 'fly', cp.x + Math.cos(flyAngle) * R, cp.y + Math.sin(flyAngle) * R * 0.55, S * 0.3, tSec);
      }
      if (v.status === 'finished') {
        // A gold star says "done, needs nothing".
        star(ctx, S * 0.32, S * 0.3, S * 0.13);
      }
    }
    ctx.restore();

    // Request bubble with its shrinking ring (top right).
    if (v.req) {
      const bx = cx + S * 0.27 + (reqLeft <= c.warnMs ? Math.sin(tSec * 60) * 2 : 0), by = cy - S * 0.27;
      const r = S * 0.2;
      const frac = (v.req.deadline - now) / (v.req.deadline - v.req.at);
      bubble(ctx, bx, by, r, reqLeft <= c.warnMs);
      drawIcon(ctx, NEED_ICON[v.req.kind], bx, by, r * (v.req.kind === 'swarm' ? 2 : 1.5), tSec);
      ring(ctx, bx, by, r + 3, frac, reqLeft <= c.warnMs, 4);
      if (v.req.kind === 'fly' && c.swatsNeeded > 1) {
        // Swats needed: filled pips for swats done.
        for (let k = 0; k < c.swatsNeeded; k++) {
          ctx.beginPath();
          ctx.arc(bx - 6 + k * 12, by + r + 9, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = k < v.req.swats ? INK : '#ffffff';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
      }
    }
    // Weed timer (bottom left).
    if (v.weed) {
      const bx = cx - S * 0.3, by = cy + S * 0.3, r = S * 0.13;
      bubble(ctx, bx, by, r, weedLeft <= c.warnMs);
      drawIcon(ctx, 'weed', bx, by, r * 1.5);
      ring(ctx, bx, by, r + 2.5, weedLeft / c.weedKillMs, weedLeft <= c.warnMs, 3);
    }

    // A teammate just did something here: their colour, initial and tool.
    const last = p.last;
    if (last && last.by !== d.me && now - last.at < 1100 && now >= last.at - 200) {
      const look = d.player(last.by);
      if (look) {
        const age = Math.max(0, now - last.at) / 1100;
        ctx.save();
        ctx.globalAlpha = 1 - age * age;
        const bx = o.x + S * 0.18, by = o.y + S * 0.18, r = S * 0.15;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fillStyle = look.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(S * 0.2)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(look.initial, bx, by + 1);
        const icon = last.tool === 'pick' ? 'apple' : TOOL_ICON[last.tool as Tool];
        if (icon) {
          ctx.beginPath();
          ctx.arc(bx + r * 1.15, by + r * 0.9, r * 0.8, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.strokeStyle = look.color;
          ctx.lineWidth = 2;
          ctx.stroke();
          drawIcon(ctx, icon, bx + r * 1.15, by + r * 0.9, r * 1.3);
        }
        ctx.restore();
      }
    }

    // Wrong tool: a big ✖ for a moment.
    if (wrongRecently) {
      ctx.save();
      ctx.globalAlpha = 1 - wrongAge / 600;
      ctx.strokeStyle = '#e8202a';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      const d2 = S * 0.18;
      ctx.beginPath();
      ctx.moveTo(cx - d2, cy - d2); ctx.lineTo(cx + d2, cy + d2);
      ctx.moveTo(cx + d2, cy - d2); ctx.lineTo(cx - d2, cy + d2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawParticles(ctx, d.particles, perf, S);
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/** Spawn fruit that pops off a tree with a bounce, plus a "+1". */
export function popFruit(list: Particle[], L: Layout, i: number, v: TreeView, spot: number, perf: number) {
  const o = plotOrigin(L, i);
  const S = L.S;
  const cp = canopyOf(4, 1, S);
  const [fx, fy] = FRUIT_SPOTS[spot % FRUIT_SPOTS.length];
  const x = o.x + S / 2 + cp.x + fx * cp.r * 0.95, y = o.y + S / 2 + cp.y + fy * cp.r * 0.85;
  const dir = fx >= 0 ? 1 : -1;
  list.push({ kind: 'fruit', x, y, vx: dir * (40 + (spot * 13) % 40), vy: -260, floor: o.y + S * 0.9, born: perf, life: 900 });
  list.push({ kind: 'plus', x: o.x + S / 2, y: o.y + S * 0.2, vx: 0, vy: -45, floor: 0, born: perf, life: 800 });
  void v;
}

export function burst(list: Particle[], L: Layout, i: number, kind: 'spark' | 'dirt' | 'mist', perf: number, color?: string) {
  const o = plotOrigin(L, i);
  const n = kind === 'dirt' ? 7 : 9;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + (kind === 'dirt' ? Math.PI : 0) * 0.5;
    const sp = kind === 'dirt' ? 90 : 120;
    list.push({
      kind, x: o.x + L.S / 2, y: o.y + L.S * (kind === 'dirt' ? 0.75 : 0.45),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'dirt' ? 80 : 20), floor: o.y + L.S * 0.95,
      born: perf, life: kind === 'mist' ? 600 : 500, color,
    });
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, list: Particle[], perf: number, S: number) {
  for (let k = list.length - 1; k >= 0; k--) {
    const p = list[k];
    const age = perf - p.born;
    if (age > p.life) { list.splice(k, 1); continue; }
    const t = age / 1000;
    const fade = Math.min(1, (p.life - age) / 250);
    ctx.save();
    ctx.globalAlpha = fade;
    if (p.kind === 'fruit') {
      // Simple bounce on the plot floor.
      const g = 1300;
      let y = p.y + p.vy * t + 0.5 * g * t * t;
      if (y > p.floor) { const over = y - p.floor; y = p.floor - over * 0.35; }
      drawIcon(ctx, 'apple', p.x + p.vx * t, y, S * 0.2);
    } else if (p.kind === 'plus') {
      const y = p.y + p.vy * t;
      const sc = 1 + 0.4 * Math.max(0, 1 - age / 150);
      ctx.font = `900 ${Math.round(20 * sc)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeText('+1', p.x, y);
      ctx.fillStyle = '#ffe14d';
      ctx.fillText('+1', p.x, y);
    } else {
      const x = p.x + p.vx * t, y = p.y + p.vy * t + (p.kind === 'dirt' ? 300 * t * t : 0);
      ctx.beginPath();
      ctx.arc(x, y, p.kind === 'dirt' ? 3 : 3.5 * (1 - age / p.life) + 1, 0, Math.PI * 2);
      ctx.fillStyle = p.color ?? (p.kind === 'dirt' ? '#7b4f2c' : p.kind === 'mist' ? '#cdb3f2' : '#ffe14d');
      ctx.fill();
    }
    ctx.restore();
  }
}
