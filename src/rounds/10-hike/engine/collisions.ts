// Walkable area made of "capsules": each piece of trail is a line segment
// with a half width at each end. A hiker can stand anywhere inside any
// capsule. Hikers do not collide with each other.

export interface Seg {
  ax: number; ay: number; ar: number; // start point and half width
  bx: number; by: number; br: number; // end point and half width
  len: number;
  s0: number; // distance along its path where this segment starts
}

export function makeSegs(points: [number, number, number][]): Seg[] {
  const out: Seg[] = [];
  let s = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay, ar] = points[i], [bx, by, br] = points[i + 1];
    const len = Math.hypot(bx - ax, by - ay) || 0.0001;
    out.push({ ax, ay, ar, bx, by, br, len, s0: s });
    s += len;
  }
  return out;
}

/** Closest point of a segment to (x, y): t (0..1), the point, the distance, the half width there. */
export function project(sg: Seg, x: number, y: number) {
  const dx = sg.bx - sg.ax, dy = sg.by - sg.ay;
  let t = ((x - sg.ax) * dx + (y - sg.ay) * dy) / (sg.len * sg.len);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = sg.ax + dx * t, cy = sg.ay + dy * t;
  return { t, cx, cy, d: Math.hypot(x - cx, y - cy), rad: sg.ar + (sg.br - sg.ar) * t };
}

/** The segment that (x, y) is most inside of (or least outside of). */
export function bestSeg(segs: Seg[], x: number, y: number, r: number) {
  let best: Seg | null = null;
  let bestOver = Infinity;
  let bestP: ReturnType<typeof project> | null = null;
  for (const sg of segs) {
    const p = project(sg, x, y);
    const over = p.d - (p.rad - r);
    if (over < bestOver) { bestOver = over; best = sg; bestP = p; }
  }
  return { seg: best, p: bestP, over: bestOver };
}

/** Move (x, y) to the nearest spot where a circle of radius r fits on the trail. */
export function constrain(segs: Seg[], x: number, y: number, r: number) {
  const { p, over } = bestSeg(segs, x, y, r);
  if (!p || over <= 0) return { x, y };
  const allowed = Math.max(0, p.rad - r);
  const k = p.d > 0 ? allowed / p.d : 0;
  return { x: p.cx + (x - p.cx) * k, y: p.cy + (y - p.cy) * k };
}

export function inCircle(px: number, py: number, cx: number, cy: number, r: number) {
  const dx = px - cx, dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

/** Something you cannot walk through: a circle, or a fat line from (x, y) to (x2, y2). */
export interface Blocker { x: number; y: number; r: number; x2?: number; y2?: number }

/** Push a circle of radius r at (x, y) out of every blocker it overlaps. */
export function pushOut(x: number, y: number, r: number, blockers: Blocker[]) {
  for (const b of blockers) {
    let cx = b.x, cy = b.y;
    if (b.x2 != null && b.y2 != null) {
      // Closest point on the line piece.
      const dx = b.x2 - b.x, dy = b.y2 - b.y;
      const l2 = dx * dx + dy * dy || 1;
      let t = ((x - b.x) * dx + (y - b.y) * dy) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      cx = b.x + dx * t;
      cy = b.y + dy * t;
    }
    const min = b.r + r;
    const ddx = x - cx, ddy = y - cy;
    const d = Math.hypot(ddx, ddy);
    if (d >= min) continue;
    if (d < 0.001) { y = cy - min; continue; } // dead centre: pop out downhill
    x = cx + (ddx / d) * min;
    y = cy + (ddy / d) * min;
  }
  return { x, y };
}
