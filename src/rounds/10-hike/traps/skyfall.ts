// Sky fall: trees drop out of the sky onto a room, on the round clock,
// following a pattern you can read (rows, a checkerboard, a sweep...). It is
// the same every try and runs whether anyone is there or not. A small
// shadow grows on the ground just before each tree lands (that is fair), the
// landing squashes anyone in that square, then the tree sinks back into the
// ground. Landed trees do not block you.
// Beat it: stand at the edge, watch the pattern, and step into the squares
// that have just been hit, one beat at a time.
//
// The room is a grid of square cells, `cell` units wide. (x, y) is the
// middle of the bottom-left cell. `pattern` is a list of text rows, TOP row
// first (as you see it on screen); each character is one cell:
//   a digit 0-9 = the beat that cell is hit on, "." = never hit.
// One loop of the pattern has `beats` beats of `beatMs` each (beats defaults
// to the highest digit + 1). Params: cell, pattern, beatMs, beats, offsetMs,
// shadowMs (how long the shadow grows), dropMs (how long the visible fall
// takes), stayMs (tree stands after landing), sinkMs, h.
import type { Pt, TrapDef, TrapType } from './types';
import { clamp01, debugRect, loopTime, num, treeKind } from './geom';

interface Cell { x: number; y: number; beat: number; i: number }

const rows = (def: TrapDef) => (Array.isArray(def.pattern) ? (def.pattern as string[]) : ['0']);

/** Every cell that gets hit, with its world centre and beat. */
function cells(def: TrapDef): Cell[] {
  const size = num(def, 'cell', 70), list = rows(def), out: Cell[] = [];
  list.forEach((row, r) => {
    const fromBottom = list.length - 1 - r;
    for (let col = 0; col < row.length; col++) {
      const ch = row[col];
      if (ch >= '0' && ch <= '9') out.push({ x: def.x + col * size, y: def.y + fromBottom * size, beat: +ch, i: out.length });
    }
  });
  return out;
}

function timing(def: TrapDef) {
  const all = cells(def);
  const beats = num(def, 'beats', Math.max(0, ...all.map((c) => c.beat)) + 1);
  const beatMs = num(def, 'beatMs', 1000);
  return {
    beatMs, period: beats * beatMs, offset: num(def, 'offsetMs', 0),
    shadow: num(def, 'shadowMs', 500), drop: num(def, 'dropMs', 300), stay: num(def, 'stayMs', 300), sink: num(def, 'sinkMs', 300),
  };
}

/** ms since this cell's tree landed most recently (negative = landing soon). Picks the nearest landing. */
function sinceLanding(def: TrapDef, c: Cell, now: number) {
  const t = timing(def);
  let d = loopTime(now - c.beat * t.beatMs, t.period, t.offset); // 0 .. period since the last landing
  if (d > t.period / 2) d -= t.period; // closer to the next one
  return d;
}

const inCell = (p: Pt, c: Cell, half: number) => Math.abs(p.x - c.x) <= half && Math.abs(p.y - c.y) <= half;

export const skyfall: TrapType = {
  box: (def) => {
    const size = num(def, 'cell', 70), list = rows(def);
    const w = Math.max(...list.map((r) => r.length)) * size, hgt = list.length * size;
    return [def.x - size, def.y - size, def.x + w + size, def.y + hgt + num(def, 'h', 130) * 3];
  },
  trigger: () => ({ x: 0, y: 0, r: 0 }), // runs on the clock, not on people
  update(def, env) {
    if (!env.me) return null;
    const half = num(def, 'cell', 70) / 2;
    for (const c of cells(def)) {
      const d = sinceLanding(def, c, env.now);
      if (d >= -60 && d <= 120 && inCell(env.me, c, half)) return 'sky';
    }
    return null;
  },
  drawGround(g, def, env) {
    // The shadow of a tree that is about to land grows under it (soft, small).
    const t = timing(def), half = num(def, 'cell', 70) / 2;
    for (const c of cells(def)) {
      const d = sinceLanding(def, c, env.now);
      if (d < -t.shadow || d > t.stay) continue;
      const p = d < 0 ? 1 + d / t.shadow : 1;
      g.fillStyle = `rgba(30, 50, 20, ${0.1 + 0.2 * p})`;
      g.beginPath();
      g.ellipse(c.x, -c.y, half * 0.75 * p, half * 0.38 * p, 0, 0, Math.PI * 2);
      g.fill();
    }
  },
  draw(g, def, env, art) {
    const t = timing(def), h = num(def, 'h', 130);
    // Higher cells first, so nearer trees overlap them.
    const list = cells(def).sort((a, b) => b.y - a.y);
    for (const c of list) {
      const d = sinceLanding(def, c, env.now);
      if (d < -t.drop || d > t.stay + t.sink) continue;
      if (d < 0) {
        // Falling: comes down fast from high above the screen spot.
        const f = -d / t.drop;
        art.tree(g, c.x, c.y + f * f * h * 3, { h, kind: treeKind(def, c.i) });
      } else if (d <= t.stay) {
        // Landed: a little squash on impact.
        const bounce = d < 120 ? 1 - 0.15 * Math.sin((d / 120) * Math.PI) : 1;
        art.tree(g, c.x, c.y, { h: h * bounce, kind: treeKind(def, c.i) });
      } else {
        // Sinking back into the ground.
        const s = 1 - clamp01((d - t.stay) / t.sink);
        art.tree(g, c.x, c.y, { h: h * Math.max(0.05, s), kind: treeKind(def, c.i), alpha: 0.4 + 0.6 * s });
      }
    }
  },
  // Drawn in front of the whole room: they come from the sky.
  sortY: (def) => def.y - num(def, 'cell', 70),
  debug(g, def, env) {
    const half = num(def, 'cell', 70) / 2;
    for (const c of cells(def)) {
      const d = sinceLanding(def, c, env.now);
      const hot = d >= -60 && d <= 120;
      debugRect(g, c.x - half, c.y - half, c.x + half, c.y + half, hot ? 'rgba(255,60,60,0.95)' : 'rgba(255,200,60,0.5)');
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.font = 'bold 16px sans-serif';
      g.fillText(String(c.beat), c.x - 4, -c.y + 6);
    }
  },
  clear: (def) => cells(def).map((c) => ({ x: c.x, y: c.y, r: num(def, 'cell', 70) * 0.6 })),
};
