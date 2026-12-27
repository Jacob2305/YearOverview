// Draws one frame: the grass plateau, the sunken path with its cliff face and
// flat decoration, then trees/traps/rocks/hikers sorted by height (things
// further up are drawn first, so nearer ones overlap them), then the screen
// overlay (soft vignette, arrows to teammates, summit compass, joystick).
// Only what is on screen is drawn.
import type { HikeContent } from './content';
import type { TrapArt, TrapEnv } from './traps/types';
import type { HikerSim } from './sim';
import { FLAG, safeId, type TeamLink } from './sync';
import { decorIn, flagSpot, trapElapsed, type Decor, type World } from './world';
import { makeTreeArt } from './render/trees';
import { fallRotation } from './traps/geom';
import { drawGrave, drawHiker, makeHikerSprite, type HikerSprite } from './render/hikers';
import { drawBush, drawCheckpoint, drawRestStop, drawFlag, drawFlatDecor, drawRock, drawSign, drawTrail, label, makeGrassPattern } from './render/trail';
import { toScreen, visibleRange, type Camera } from './engine/camera';
import type { Stick } from './engine/joystick';

export interface Art extends TrapArt {
  plateau: CanvasPattern | string;
  floor: CanvasPattern | string;
  setHikers(list: { x: number; y: number }[]): void;
  hiker(id: string, name: string, index: number, isMe: boolean): HikerSprite;
}

export function makeArt(c: HikeContent, g: CanvasRenderingContext2D): Art {
  const col = c.colors;
  const trees = makeTreeArt(col.tree);
  const hikers = new Map<string, HikerSprite>();
  return {
    tree: trees.tree,
    setHikers: trees.setHikers,
    rock: (gg, x, y, r) => drawRock(gg, x, y, r, col),
    // A rest stop with its shade tree (the same for the real ones and the
    // fake one; the fake one's tree falls over: tilt 0 standing .. 1 flat).
    restStop(gg, x, y, name, reached, now, tilt = 0) {
      const t = c.restStopTree;
      const drawTree = () => trees.tree(gg, x + t.dx, y + t.dy, { h: t.h, kind: t.kind, angle: fallRotation(t.angle, tilt) });
      if (tilt <= 0) drawTree(); // standing: behind the seats
      drawRestStop(gg, x, y, name, reached, col, now);
      if (tilt > 0) drawTree(); // falling or fallen: on top of them
    },
    flag: (gg, x, y, now) => drawFlag(gg, x, y, c.text.summitLabel, now, col),
    label,
    colors: { ink: col.ink, trunk: col.tree.trunk, water: col.water, waterLight: col.waterLight, floor: col.floor, plateau: col.plateau, cliff: col.cliffDark, stone: col.stone, wood: col.wood },
    plateau: makeGrassPattern(g, col.plateau, col.plateauDark, 7) ?? col.plateau,
    floor: makeGrassPattern(g, col.floor, col.floorDark, 3) ?? col.floor,
    hiker(id, name, index, isMe) {
      const key = `${id}|${name}|${index}|${isMe}`;
      let s = hikers.get(key);
      if (!s) {
        s = makeHikerSprite({
          color: c.hikerColors[index % c.hikerColors.length],
          icon: c.hikerIcons[index % c.hikerIcons.length],
          name, isMe,
        }, col.ink);
        hikers.set(key, s);
      }
      return s;
    },
  };
}

export interface Shown {
  link: TeamLink; // the team on screen (mine or a spectated one)
  stage: number; // 0 = practice, 1 = the real climb
  members: { id: string; name: string }[]; // sorted, for colours/icons
  sim: HikerSim | null; // set when it is my own team
}

export interface FrameOpts {
  c: HikeContent;
  world: World;
  art: Art;
  cam: Camera;
  dpr: number;
  now: number; // round clock
  perf: number;
  shown: Shown;
  debug: boolean;
  stick: Stick | null;
  fps: number | null;
  gpsLost: boolean;
  wouldDie: boolean;
  vignette: HTMLCanvasElement | null;
}

const EMPTY_LOCAL: Record<string, number> = {};
const decorBuf: Decor[] = [];

export function drawFrame(g: CanvasRenderingContext2D, o: FrameOpts) {
  const { c, world, art, cam, dpr, now, perf, shown } = o;
  const { k } = cam;
  const sim = shown.sim;
  const link = shown.link;
  const me = sim?.me ?? null;
  const vis = visibleRange(cam);
  const inBox = (b: [number, number, number, number], pad = 0) => b[2] > vis.left - pad && b[0] < vis.right + pad && b[3] > vis.bottom - pad && b[1] < vis.top + pad;

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = c.colors.plateau;
  g.fillRect(0, 0, cam.w, cam.h);
  g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (cam.w / 2 - cam.x * k), dpr * (cam.anchor + cam.y * k));
  g.fillStyle = art.plateau;
  g.fillRect(vis.left - 20, -vis.top - 20, vis.right - vis.left + 40, vis.top - vis.bottom + 40);

  // ---- ground: the sunken path with its cliff face, then flat decoration ----
  drawTrail(g, world.trail.all, vis.left, vis.bottom, vis.right, vis.top, { colors: c.colors, floor: art.floor, wallH: c.wallHeight });
  const decor = decorIn(world, vis.left - 40, vis.bottom - 40, vis.right + 40, vis.top + 60, decorBuf);
  for (const d of decor) if (d.kind <= 1) drawFlatDecor(g, d, c.colors);

  // Positions of the hikers of the team on screen.
  const people: { id: string; x: number; y: number; alive: boolean; r: ReturnType<TeamLink['remotes']['get']> }[] = [];
  for (const r of link.remotes.values()) {
    if (r.a !== shown.stage) continue;
    const p = link.glide(r, perf, c.interpDelayMs);
    people.push({ id: r.id, x: p.x, y: p.y, alive: !(r.flags & FLAG.dead), r });
  }
  const others = people.filter((p) => p.alive).map((p) => ({ x: p.x, y: p.y }));

  const inPractice = sim ? sim.phase === 'practice' : shown.stage === 0;
  const envFor = (t: World['traps'][number]): TrapEnv => {
    let e: number | null;
    if (sim) e = sim.trapE(t);
    else e = trapElapsed(t, link.trapCycle(t.def.id)?.at, now); // watching another team: its latest go
    return {
      e, now, dt: 0, others,
      me: me && me.alive && !me.top ? { x: me.x, y: me.y, r: c.hikerRadius, still: me.still } : null,
      local: sim ? sim.local(t.def.id) : EMPTY_LOCAL,
      rearm: c.rearmMs,
    };
  };
  const traps = (inPractice ? world.practiceTraps : world.traps).filter((t) => inBox(t.box, 40));
  const envs = traps.map(envFor);
  traps.forEach((t, i) => t.type.drawGround?.(g, t.def, envs[i], art));

  // Graves stay: every death of the team, its only memory.
  for (const gr of link.graves) {
    if (gr.x < vis.left - 20 || gr.x > vis.right + 20 || gr.y < vis.bottom - 20 || gr.y > vis.top + 40) continue;
    drawGrave(g, gr.x, gr.y, false, c.colors.grave, c.colors.ink);
  }

  // Trees in front of these hikers are drawn see-through.
  const spots = others.slice();
  if (me && me.alive) spots.push({ x: me.x, y: me.y });
  art.setHikers(spots);

  // ---- upright things, sorted ----
  const items: { y: number; draw: () => void }[] = [];
  for (const d of decor) {
    if (d.kind === 2) items.push({ y: d.y, draw: () => drawRock(g, d.x, d.y, 11 + d.size * 9, c.colors) });
    else if (d.kind === 3) items.push({ y: d.y, draw: () => drawBush(g, d.x, d.y, d.size, c.colors) });
  }
  traps.forEach((t, i) => {
    if (t.type.draw) items.push({ y: t.sortY, draw: () => t.type.draw!(g, t.def, envs[i], art) });
  });
  c.restStops.forEach((cs, i) => {
    if (cs.x > vis.left - 260 && cs.x < vis.right + 260 && cs.y > vis.bottom - 260 && cs.y < vis.top + 120) {
      // Blue flag = it is my checkpoint (another team: plain).
      items.push({ y: cs.y + 1, draw: () => art.restStop(g, cs.x, cs.y, cs.name, !!sim?.reachedRestStop(i + 1), now) });
    }
  });
  // The small checkpoint flags (blue once they are mine).
  world.checkpoints.forEach((cp, i) => {
    const f = flagSpot(cp);
    if (cp.restStop || f.x < vis.left - 60 || f.x > vis.right + 60 || f.y < vis.bottom - 20 || f.y > vis.top + 100) return;
    items.push({ y: f.y, draw: () => drawCheckpoint(g, f.x, f.y, !!sim?.hasCheckpoint(i + 1), c.colors) });
  });
  for (const s of c.signs) {
    if (s.x > vis.left - 60 && s.x < vis.right + 60 && s.y > vis.bottom - 20 && s.y < vis.top + 100) items.push({ y: s.y, draw: () => drawSign(g, s.x, s.y, s.text, s.angle, c.colors) });
  }
  const top = world.trail.summit;
  if (top.x > vis.left - 150 && top.x < vis.right + 150 && top.y > vis.bottom - 40 && top.y < vis.top + 200) {
    items.push({ y: top.y + 20, draw: () => art.flag(g, top.x, top.y + 20, now) });
  }
  // Hikers.
  const indexOf = (id: string) => Math.max(0, shown.members.findIndex((m) => safeId(m.id) === id));
  const nameOf = (id: string) => shown.members.find((m) => safeId(m.id) === id)?.name ?? '?';
  for (const p of people) {
    const r = p.r!;
    const stale = perf - r.lastChange > c.staleMs || !!(r.flags & FLAG.away);
    items.push({
      y: p.y,
      draw: () => drawHiker(g, art.hiker(p.id, nameOf(p.id), indexOf(p.id), false), {
        x: p.x, y: p.y, alive: p.alive, moving: perf - r.lastChange < 300, kind: r.kind, deadMs: perf - r.deadSeen, faded: stale,
      }, perf),
    });
  }
  if (sim && me) {
    const id = sim.myId;
    items.push({
      y: me.y,
      draw: () => drawHiker(g, art.hiker(id, sim.net.me.name, indexOf(id), true), {
        x: me.x, y: me.y, alive: me.alive, moving: me.moving, kind: me.kind, deadMs: now - me.diedAt, faded: sim.hidden,
      }, perf),
    });
  }
  items.sort((a, b) => b.y - a.y);
  for (const it of items) it.draw();

  if (o.debug) {
    for (const [i, t] of traps.entries()) {
      t.type.debug?.(g, t.def, envs[i]);
      if (t.trig.r > 0) {
        g.strokeStyle = 'rgba(80, 160, 255, 0.9)';
        g.setLineDash([6, 6]);
        g.lineWidth = 2;
        g.beginPath();
        g.arc(t.trig.x, -t.trig.y, t.trig.r, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }
    }
    // What blocks walking (white).
    for (const b of sim?.solids ?? []) {
      g.strokeStyle = 'rgba(255,255,255,0.95)';
      g.lineWidth = 2;
      g.beginPath();
      if (b.x2 == null || b.y2 == null) g.arc(b.x, -b.y, b.r, 0, Math.PI * 2);
      else { g.moveTo(b.x, -b.y); g.lineTo(b.x2, -b.y2); g.lineWidth = Math.max(2, b.r * 2); g.globalAlpha = 0.4; }
      g.stroke();
      g.globalAlpha = 1;
    }
    if (me) {
      g.strokeStyle = '#fff';
      g.beginPath();
      g.arc(me.x, -me.y, c.hikerRadius, 0, Math.PI * 2);
      g.stroke();
    }
  }

  // ---- screen overlay ----
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (o.vignette) g.drawImage(o.vignette, 0, 0, cam.w, cam.h);
  // Arrows to teammates off screen.
  for (const p of people) {
    if (!p.alive) continue;
    const s = toScreen(cam, p.x, p.y);
    if (s.x > 0 && s.x < cam.w && s.y > 0 && s.y < cam.h) continue;
    const m = 30;
    const cx = cam.w / 2, cy = cam.anchor;
    const dx = s.x - cx, dy = s.y - cy;
    const f = Math.min((cam.w / 2 - m) / Math.abs(dx || 1e-6), (cam.h / 2 - m) / Math.abs(dy || 1e-6));
    const ax = Math.max(m, Math.min(cam.w - m, cx + dx * f)), ay = Math.max(m, Math.min(cam.h - m, cy + dy * f));
    const ang = Math.atan2(dy, dx);
    g.save();
    g.translate(ax, ay);
    g.rotate(ang);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.strokeStyle = c.colors.ink;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(26, 0); g.lineTo(14, -9); g.lineTo(14, 9);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
    const spr = art.hiker(p.id, nameOf(p.id), indexOf(p.id), false);
    g.drawImage(spr.body, ax - 15, ay - 15, 30, 30);
  }
  // Summit compass (as the crow flies; useless in the "GPS lost" section).
  if (sim && !inPractice) {
    const cx = cam.w - 46, cy = 38; // far enough in that the distance label fits
    g.fillStyle = 'rgba(20,24,22,0.85)';
    g.strokeStyle = '#d8d2c4';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, 24, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    const at = me ?? { x: 0, y: 0 };
    const ang = o.gpsLost ? perf / 140 : Math.atan2(top.x - at.x, top.y - at.y);
    g.save();
    g.translate(cx, cy);
    g.rotate(ang);
    g.fillStyle = '#ef476f';
    g.beginPath();
    g.moveTo(0, -17); g.lineTo(8, 6); g.lineTo(0, 1); g.lineTo(-8, 6);
    g.closePath();
    g.fill();
    g.restore();
    const left = Math.max(0, Math.round(world.length - sim.myS));
    label(g, cx, cy + 38, o.gpsLost ? '???' : `${left} m`, 15, '#e8e0d0', 'rgba(20,24,22,0.85)');
  }
  // Joystick.
  const st = o.stick;
  if (st && st.active) {
    g.fillStyle = 'rgba(0,0,0,0.14)';
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(st.baseX, st.baseY, st.radius, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    const dx = st.knobX - st.baseX, dy = st.knobY - st.baseY;
    const m = Math.hypot(dx, dy), lim = Math.min(1, st.radius / (m || 1));
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.beginPath();
    g.arc(st.baseX + dx * lim, st.baseY + dy * lim, 26, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  if (o.wouldDie) {
    g.strokeStyle = 'rgba(255,0,0,0.8)';
    g.lineWidth = 10;
    g.strokeRect(5, 5, cam.w - 10, cam.h - 10);
  }
  if (o.fps != null) label(g, 36, cam.h - 16, `${o.fps} fps`, 14, '#fff', 'rgba(0,0,0,0.6)');
}
