// The ground of a bright, sunny hillside seen from above at a slant:
// a raised grass plateau everywhere, with the walkable path sunk into it
// (grass with a grey stone-slab walkway down the middle). Where the plateau
// meets the far side of the path, its tan rock cliff face shows. Plus the
// decoration (grass tufts, flowers, boulders, bushes), restStops, signs and
// the red summit flag. Draws in world units at (x, -y).

export interface TrailPiece { ax: number; ay: number; ar: number; bx: number; by: number; br: number }

export interface GroundColors {
  plateau: string; plateauDark: string; rim: string; floor: string; floorDark: string; floorShadow: string;
  cliff: string; cliffDark: string; stone: string; stoneEdge: string;
  ink: string; rock: string; rockLight: string; rockDark: string;
  bush: string; bushLight: string; tuft: string; tuftLight: string; flowers: string[];
  wood: string; logDark: string; logEnd: string; stopFlag: string; summitFlag: string;
}

/** A small grass texture, made once and repeated. */
export function makeGrassPattern(g: CanvasRenderingContext2D, base: string, dark: string, seed: number): CanvasPattern | null {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 96;
  const t = tile.getContext('2d')!;
  t.fillStyle = base;
  t.fillRect(0, 0, 96, 96);
  t.strokeStyle = dark;
  t.lineWidth = 2;
  t.lineCap = 'round';
  let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < 14; i++) {
    const x = rnd() * 96, y = rnd() * 96;
    t.beginPath(); t.moveTo(x, y); t.lineTo(x - 2, y - 5); t.moveTo(x + 3, y); t.lineTo(x + 4, y - 6); t.stroke();
  }
  return g.createPattern(tile, 'repeat');
}

/** One capsule as a single closed outline (always traced the same way round, so many of them fill as one shape). */
function capsule(g: CanvasRenderingContext2D, s: TrailPiece, dy: number, grow = 0) {
  const ax = s.ax, ay = -s.ay + dy, bx = s.bx, by = -s.by + dy;
  let dx = bx - ax, dyy = by - ay;
  const len = Math.hypot(dx, dyy);
  if (len < 0.001) { dx = 1; dyy = 0; } else { dx /= len; dyy /= len; }
  const nx = -dyy, ny = dx;
  const an = Math.atan2(ny, nx);
  const ar = s.ar + grow, br = s.br + grow;
  g.moveTo(ax + nx * ar, ay + ny * ar);
  g.lineTo(bx + nx * br, by + ny * br);
  g.arc(bx, by, br, an, an + Math.PI, true);
  g.lineTo(ax - nx * ar, ay - ny * ar);
  g.arc(ax, ay, ar, an + Math.PI, an, true);
  g.closePath();
}

function fillPieces(g: CanvasRenderingContext2D, pieces: TrailPiece[], dy: number, fill: string | CanvasPattern, grow = 0) {
  g.fillStyle = fill;
  g.beginPath();
  for (const s of pieces) capsule(g, s, dy, grow);
  g.fill();
}

export interface TrailStyle { colors: GroundColors; floor: CanvasPattern | string; wallH: number }

/** Every trail piece that touches the view box: cliff face, grass floor, stone walkway. */
export function drawTrail(g: CanvasRenderingContext2D, pieces: TrailPiece[], x0: number, y0: number, x1: number, y1: number, st: TrailStyle) {
  const c = st.colors, H = st.wallH;
  const vis = pieces.filter((s) => {
    const r = Math.max(s.ar, s.br) + H + 10;
    return Math.max(s.ax, s.bx) + r > x0 && Math.min(s.ax, s.bx) - r < x1 && Math.max(s.ay, s.by) + r > y0 && Math.min(s.ay, s.by) - r < y1;
  });
  if (!vis.length) return;
  // A dark rim round the edge of the path, so the side and near edges show too.
  fillPieces(g, vis, 0, c.rim, 3.5);
  g.save();
  // Everything below stays inside the sunken area + its far cliff face.
  g.beginPath();
  for (const s of vis) { capsule(g, s, 0); capsule(g, s, -H); }
  g.clip();
  g.fillStyle = c.cliff; // the upper cliff face
  g.fillRect(x0 - 50, -y1 - 50, x1 - x0 + 100, y1 - y0 + 100);
  fillPieces(g, vis, -H * 0.45, c.cliffDark); // the lower, shadier part of the cliff
  fillPieces(g, vis, 0, c.floorShadow); // shade at the foot of the cliff
  fillPieces(g, vis, 8, st.floor); // the grass floor
  g.restore();
  // The stone-slab walkway down the middle.
  g.lineCap = 'round';
  for (const pass of [0, 1, 2]) {
    for (const s of vis) {
      const w = Math.max(12, Math.min(30, Math.min(s.ar, s.br) * 0.55));
      g.strokeStyle = pass === 0 ? c.stoneEdge : pass === 1 ? c.stone : c.stoneEdge;
      g.lineWidth = pass === 0 ? w + 5 : pass === 1 ? w : w;
      if (pass === 2) g.setLineDash([2.5, 26]);
      g.beginPath();
      g.moveTo(s.ax, -s.ay);
      g.lineTo(s.bx, -s.by);
      g.stroke();
      if (pass === 2) g.setLineDash([]);
    }
  }
  g.lineCap = 'butt';
}

// ------------------------------------------------------------- decor --
export interface DecorItem { x: number; y: number; kind: number; size: number; v: number }

/** Flat decoration (grass tufts and flowers), drawn on the ground. */
export function drawFlatDecor(g: CanvasRenderingContext2D, d: DecorItem, c: GroundColors) {
  const X = d.x, Y = -d.y, s = d.size;
  if (d.kind === 0) {
    // Grass tuft: a little fan of spiky blades.
    for (let i = -2; i <= 2; i++) {
      g.fillStyle = i % 2 ? c.tuftLight : c.tuft;
      const bx = X + i * 3.5 * s;
      g.beginPath();
      g.moveTo(bx - 3 * s, Y);
      g.lineTo(bx + i * 2.5 * s, Y - (11 + (2 - Math.abs(i)) * 4) * s);
      g.lineTo(bx + 3 * s, Y);
      g.closePath();
      g.fill();
    }
  } else {
    // Flower: five petals and a yellow middle.
    const col = c.flowers[d.v % c.flowers.length];
    g.fillStyle = c.tuft;
    g.fillRect(X - 1, Y - 6 * s, 2, 6 * s);
    g.fillStyle = col;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.beginPath(); g.arc(X + Math.cos(a) * 4 * s, Y - 8 * s + Math.sin(a) * 4 * s, 3.2 * s, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#ffd23f';
    g.beginPath(); g.arc(X, Y - 8 * s, 2.4 * s, 0, Math.PI * 2); g.fill();
  }
}

/** A grey rounded boulder sitting at world (x, y). */
export function drawRock(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: GroundColors) {
  const X = x, Y = -y;
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath(); g.ellipse(X + 3, Y + r * 0.2, r * 1.05, r * 0.45, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = c.ink;
  g.beginPath(); g.ellipse(X, Y - r * 0.45, r + 2, r * 0.8 + 2, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = c.rockDark;
  g.beginPath(); g.ellipse(X, Y - r * 0.45, r, r * 0.8, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = c.rock;
  g.beginPath(); g.ellipse(X - r * 0.1, Y - r * 0.6, r * 0.85, r * 0.62, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = c.rockLight;
  g.beginPath(); g.ellipse(X - r * 0.35, Y - r * 0.85, r * 0.35, r * 0.22, -0.4, 0, Math.PI * 2); g.fill();
}

/** A low round bush (clearly not a tree: no trunk, sits on the ground). */
export function drawBush(g: CanvasRenderingContext2D, x: number, y: number, s: number, c: GroundColors) {
  const X = x, Y = -y;
  const blobs: [number, number, number][] = [[-9, -8, 9], [9, -8, 9], [0, -13, 11]];
  g.fillStyle = 'rgba(0,0,0,0.16)';
  g.beginPath(); g.ellipse(X + 2, Y, 19 * s, 6 * s, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = c.ink;
  for (const [bx, by, br] of blobs) { g.beginPath(); g.arc(X + bx * s, Y + by * s, br * s + 2, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = c.bush;
  for (const [bx, by, br] of blobs) { g.beginPath(); g.arc(X + bx * s, Y + by * s, br * s, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = c.bushLight;
  g.beginPath(); g.arc(X - 3 * s, Y - 17 * s, 4 * s, 0, Math.PI * 2); g.fill();
}

// ----------------------------------------------------------- landmarks --
/** A rest stop: log seats and a big flat rock round a small campfire, and a flag (blue once reached). Used for the real ones AND the fake one. */
export function drawRestStop(g: CanvasRenderingContext2D, x: number, y: number, name: string, reached: boolean, c: GroundColors, now: number) {
  const X = x, Y = -y;
  // A big flat sitting rock at the back.
  drawRock(g, x - 6, y + 46, 30, c);
  // Checkpoint flag (back right).
  const px = X + 62, py = Y - 34;
  g.fillStyle = c.ink;
  g.fillRect(px - 3, py - 72, 6, 74);
  g.fillStyle = reached ? c.stopFlag : '#f4f4f0';
  g.strokeStyle = c.ink;
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(px + 3, py - 72); g.lineTo(px + 36, py - 62); g.lineTo(px + 3, py - 52); g.closePath(); g.fill(); g.stroke();
  // Campfire in the middle: a ring of stones, two crossed sticks and a flickering flame.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.fillStyle = i % 2 ? c.rock : c.rockDark;
    g.beginPath(); g.ellipse(X + Math.cos(a) * 16, Y + Math.sin(a) * 6, 6, 4.5, 0, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = c.wood;
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(X - 11, Y + 2); g.lineTo(X + 11, Y - 4); g.moveTo(X - 11, Y - 4); g.lineTo(X + 11, Y + 2); g.stroke();
  g.lineCap = 'butt';
  const flick = Math.sin(now / 90) * 2.5;
  g.fillStyle = '#ff7b1c';
  g.beginPath(); g.moveTo(X - 10, Y - 2); g.quadraticCurveTo(X - 4, Y - 26 - flick, X + 1, Y - 34 - flick); g.quadraticCurveTo(X + 4, Y - 22, X + 10, Y - 2); g.closePath(); g.fill();
  g.fillStyle = '#ffd23f';
  g.beginPath(); g.moveTo(X - 5, Y - 2); g.quadraticCurveTo(X, Y - 18 + flick, X + 5, Y - 2); g.closePath(); g.fill();
  // Two fat log benches, one each side of the fire.
  drawLogSeat(g, X - 58, Y + 4, 0.25, c);
  drawLogSeat(g, X + 56, Y + 8, -0.2, c);
  label(g, X, Y - 120, reached ? `✓ ${name}` : name, 16, '#fff', 'rgba(30,60,110,0.9)');
}

/** A small checkpoint flag on a wooden post (blue once it is yours, white before). */
export function drawCheckpoint(g: CanvasRenderingContext2D, x: number, y: number, mine: boolean, c: GroundColors) {
  const X = x, Y = -y;
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath(); g.ellipse(X + 3, Y, 10, 4, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = c.ink;
  g.fillRect(X - 3, Y - 56, 6, 56);
  g.fillStyle = c.wood;
  g.fillRect(X - 1.5, Y - 54, 3, 54);
  g.fillStyle = mine ? c.stopFlag : '#f4f4f0';
  g.strokeStyle = c.ink;
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(X + 3, Y - 56); g.lineTo(X + 30, Y - 48); g.lineTo(X + 3, Y - 40); g.closePath(); g.fill(); g.stroke();
  if (mine) label(g, X + 14, Y - 66, '✓', 14, '#fff', 'rgba(30,60,110,0.9)');
}

/** A fat log lying on its side to sit on, centred at CANVAS (X, Y), turned by `rot`. */
function drawLogSeat(g: CanvasRenderingContext2D, X: number, Y: number, rot: number, c: GroundColors) {
  g.save();
  g.translate(X, Y);
  g.rotate(rot);
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath(); g.ellipse(3, 4, 40, 9, 0, 0, Math.PI * 2); g.fill();
  // The bark (a rounded bar), outlined.
  g.fillStyle = c.ink;
  g.beginPath(); g.roundRect(-38, -22, 76, 24, 11); g.fill();
  g.fillStyle = c.wood;
  g.beginPath(); g.roundRect(-36, -20, 72, 20, 9); g.fill();
  g.fillStyle = c.logDark;
  g.fillRect(-30, -9, 54, 3); // a bark line
  g.fillRect(-22, -16, 30, 2);
  // The cut end, with rings.
  g.fillStyle = c.ink;
  g.beginPath(); g.ellipse(34, -10, 9, 12, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = c.logEnd;
  g.beginPath(); g.ellipse(34, -10, 7, 10, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = c.logDark;
  g.lineWidth = 1.5;
  g.beginPath(); g.ellipse(34, -10, 3.5, 5, 0, 0, Math.PI * 2); g.stroke();
  g.restore();
}

/** A wooden sign with an arrow (they lie). angle in world degrees. */
export function drawSign(g: CanvasRenderingContext2D, x: number, y: number, text: string, angle: number, c: GroundColors) {
  const X = x, Y = -y;
  g.font = '800 16px system-ui, -apple-system, "Segoe UI", sans-serif';
  const half = Math.max(46, g.measureText(text).width / 2 + 24); // room for the text and the arrow
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath(); g.ellipse(X + 3, Y, 12, 4, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = c.ink;
  g.fillRect(X - 4, Y - 52, 8, 52);
  g.fillStyle = c.wood;
  g.fillRect(X - 2, Y - 50, 4, 50);
  g.fillStyle = c.ink;
  g.fillRect(X - half - 2, Y - 80, half * 2 + 4, 32);
  g.fillStyle = '#e0a860';
  g.fillRect(X - half, Y - 78, half * 2, 28);
  label(g, X - 9, Y - 64, text, 16, c.ink);
  const a = (-angle * Math.PI) / 180;
  g.save();
  g.translate(X + half - 12, Y - 64);
  g.rotate(a);
  g.fillStyle = c.ink;
  g.beginPath(); g.moveTo(9, 0); g.lineTo(-3, -8); g.lineTo(-3, 8); g.closePath(); g.fill();
  g.restore();
}

/** The red summit flag on a little stone cairn. Used for the real one AND the fake one. */
export function drawFlag(g: CanvasRenderingContext2D, x: number, y: number, text: string, now: number, c: GroundColors) {
  const X = x, Y = -y;
  drawRock(g, x - 12, y - 2, 14, c);
  drawRock(g, x + 12, y - 4, 12, c);
  drawRock(g, x, y + 8, 11, c);
  g.fillStyle = c.ink;
  g.fillRect(X - 3, Y - 128, 6, 120);
  const wave = Math.sin(now / 200) * 5;
  g.fillStyle = c.summitFlag;
  g.strokeStyle = c.ink;
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(X + 3, Y - 128);
  g.quadraticCurveTo(X + 28, Y - 124 + wave, X + 54, Y - 114);
  g.quadraticCurveTo(X + 28, Y - 104 - wave, X + 3, Y - 98);
  g.closePath();
  g.fill();
  g.stroke();
  label(g, X, Y - 142, text, 18, c.ink, '#ffd23f');
}

/** Centred text, optionally in a box. */
export function label(g: CanvasRenderingContext2D, x: number, y: number, text: string, size: number, color = '#000', bg?: string) {
  g.font = `800 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (bg) {
    const w = g.measureText(text).width + 12;
    g.fillStyle = bg;
    g.fillRect(x - w / 2, y - size * 0.72, w, size * 1.44);
  }
  g.fillStyle = color;
  g.fillText(text, x, y + 1);
}

/** A soft vignette over the screen edges (made on resize). */
export function makeVignette(w: number, h: number, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w / 2));
  c.height = Math.max(1, Math.round(h / 2));
  const g = c.getContext('2d')!;
  const cx = c.width / 2, cy = c.height * 0.58;
  const grad = g.createRadialGradient(cx, cy, Math.min(c.width, c.height) * 0.4, cx, cy, Math.max(c.width, c.height) * 0.8);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
