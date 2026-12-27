// Cute, bright, low-poly trees. Each shape is drawn ONCE to a hidden canvas
// and then stamped (drawImage), which is fast. EVERY tree in the game (trap
// trees and harmless decoys) uses these same few shapes, so nobody can tell
// them apart.
//
// Drawing convention (as everywhere in this round): world y goes UP, the
// canvas y goes down, so we draw at (x, -y).

export interface TreeOpts { h: number; kind?: number; angle?: number; alpha?: number }
export interface TreePalette { light: string; mid: string; dark: string; outline: string; trunk: string; trunkDark: string; shadow: string }

const W = 100; // sprite size in "tree units" (scaled to the wanted height when stamped)
const H = 150;
const RES = 2.2; // sprite pixels per tree unit
export const TREE_KINDS = 3;

type Pt = [number, number];

function poly(g: CanvasRenderingContext2D, pts: Pt[], fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}

function outline(g: CanvasRenderingContext2D, pts: Pt[], color: string) {
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.lineJoin = 'round';
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.stroke();
}

/** One pine tier: a chubby triangle with a lit left facet and a shaded right facet. */
function tier(g: CanvasRenderingContext2D, cx: number, top: number, bottom: number, hw: number, p: TreePalette) {
  const mid: Pt = [cx + hw * 0.12, bottom + 5]; // the base dips a little: looks faceted
  const apex: Pt = [cx, top], left: Pt = [cx - hw, bottom], right: Pt = [cx + hw, bottom];
  outline(g, [apex, left, mid, right], p.outline);
  poly(g, [apex, left, mid], p.mid);
  poly(g, [apex, mid, right], p.dark);
  // A small bright facet near the top left, catching the sun.
  poly(g, [apex, [cx - hw * 0.45, top + (bottom - top) * 0.55], [cx - hw * 0.05, top + (bottom - top) * 0.62]], p.light);
}

function trunkShape(g: CanvasRenderingContext2D, cx: number, top: number, p: TreePalette) {
  g.fillStyle = p.outline;
  g.fillRect(cx - 9, top - 1, 18, H - top - 1);
  g.fillStyle = p.trunk;
  g.fillRect(cx - 7, top, 9, H - top - 3);
  g.fillStyle = p.trunkDark;
  g.fillRect(cx + 2, top, 5, H - top - 3);
}

function makeSprite(kind: number, p: TreePalette): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(W * RES);
  c.height = Math.round(H * RES);
  const g = c.getContext('2d')!;
  g.scale(RES, RES);
  const cx = W / 2;
  if (kind === 0) {
    // Pine with three tiers.
    trunkShape(g, cx, H - 26, p);
    tier(g, cx, 52, H - 22, 44, p);
    tier(g, cx, 26, H - 52, 36, p);
    tier(g, cx, 4, H - 82, 27, p);
  } else if (kind === 1) {
    // Chubbier pine with two tiers.
    trunkShape(g, cx, H - 26, p);
    tier(g, cx, 40, H - 22, 46, p);
    tier(g, cx, 6, H - 62, 36, p);
  } else {
    // Puffy round tree: a faceted ball on a stubby trunk.
    trunkShape(g, cx, H - 40, p);
    const ccx = cx, ccy = 62, r = 44;
    const ring: Pt[] = [];
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i / 9) * Math.PI * 2;
      const rr = r * (i % 2 ? 0.94 : 1);
      ring.push([ccx + Math.cos(a) * rr, ccy + Math.sin(a) * rr * 0.95]);
    }
    outline(g, ring, p.outline);
    const centre: Pt = [ccx - 6, ccy - 6];
    ring.forEach((pt, i) => {
      const next = ring[(i + 1) % ring.length];
      const midX = (pt[0] + next[0]) / 2;
      // Facets on the left catch the light, on the right they are in shade.
      const col = midX < ccx - 18 ? p.light : midX < ccx + 8 ? p.mid : p.dark;
      poly(g, [centre, pt, next], col);
    });
  }
  return c;
}

export function makeTreeArt(p: TreePalette) {
  const sprites: HTMLCanvasElement[] = [];
  const sprite = (kind: number) => (sprites[kind] ??= makeSprite(kind, p));

  // Hikers this frame: any tree drawn in front of one turns see-through,
  // so nobody gets lost behind leaves. Same rule for every tree.
  let spots: { x: number; y: number }[] = [];
  function setHikers(list: { x: number; y: number }[]) { spots = list; }
  function covers(x: number, y: number, w: number, h: number) {
    for (const s of spots) if (s.y > y && s.y < y + h * 0.95 && Math.abs(s.x - x) < w * 0.45) return true;
    return false;
  }

  /** A tree whose trunk base stands at world (x, y). */
  function tree(g: CanvasRenderingContext2D, x: number, y: number, o: TreeOpts) {
    const kind = (((o.kind ?? 0) % TREE_KINDS) + TREE_KINDS) % TREE_KINDS;
    const h = o.h, w = (h * W) / H;
    // Soft oval shadow on the ground (not while it is falling over).
    if (!o.angle || Math.abs(o.angle) < 0.25) {
      g.fillStyle = p.shadow;
      g.beginPath();
      g.ellipse(x + 4, -y, w * 0.42, w * 0.16, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (!o.angle && covers(x, y, w, h)) o = { ...o, alpha: (o.alpha ?? 1) * 0.45 };
    if (!o.angle && o.alpha == null) {
      g.drawImage(sprite(kind), x - w / 2, -y - h, w, h);
      return;
    }
    g.save();
    if (o.alpha != null) g.globalAlpha = o.alpha;
    g.translate(x, -y);
    if (o.angle) g.rotate(o.angle);
    g.drawImage(sprite(kind), -w / 2, -h, w, h);
    g.restore();
  }

  return { tree, setHikers };
}
