// The running kitchen on one phone: input, my cook, the shared kitchen,
// other cooks, and drawing. Everything that moves lives here, outside React.
// React only gets small updates (button labels, tickets, score) when they change.
import type { RoundNet } from '../../types';
import type { TangYuanContent } from '../content';
import { key, mapOf, planGrab, planWork, potStage, workingAt, workProgress, type GrabPlan } from '../logic/kitchen';
import { readMap, compactMap, unkey } from '../logic/map';
import type { HintCode, Kitchen, LogEntry, Order, TileKey } from '../logic/types';
import { drawItem } from '../render/items';
import { drawAuntie, drawGuideArrow, drawHighlight, drawPot, drawStack, drawStatic, drawWorkBar, itemY, type AuntieMood } from '../render/kitchen';
import { drawCook } from '../render/players';
import { createKitchenSync, createPositions, type KitchenSync, type MyAction } from '../sync';
import { attachJoystick, type Stick } from './joystick';
import { startLoop } from './loop';
import { facingTile, moveIn } from './movement';

export interface ButtonsUi {
  grabLabel: string;
  grabOk: boolean;
  workLabel: string;
  workIcon: string; // 🔨 knead / 🥄 mash
  workOk: boolean;
  workP: number; // 0..1 progress at the faced station
  working: boolean; // I am working right now
}

export interface HudUi {
  orders: Order[];
  points: number;
  served: number;
  missed: number;
  now: number; // kitchen time
  endAt: number;
  players: number;
  ready: boolean; // the shared kitchen exists
}

export interface Engine {
  grab(): void;
  work(): void;
  resize(tilePx: number): void;
  fps(): number;
  view(): Kitchen | null;
  devAct(a: MyAction): void;
  /** For tests: where my cook is and what it faces. */
  me(): { x: number; y: number; target: TileKey | null };
  stop(): void;
}

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  surface: HTMLElement; // where the joystick listens
  content: TangYuanContent;
  net: RoundNet;
  seed: string;
  kitchenMs: number;
  plan?: string; // fixed recipe plan (the practice kitchen)
  clock: () => number; // kitchen time (negative before the kitchen opens)
  players: () => number;
  /** May a finger at (x, y) (px inside the surface) start the joystick? */
  inMoveZone: (x: number, y: number) => boolean;
  onButtons: (b: ButtonsUi) => void;
  onHud: (h: HudUi) => void;
  onHint: (text: string) => void;
  onAuntie: (line: string, mood: AuntieMood) => void;
  onStick?: (s: Stick) => void; // to draw the joystick
  /** The practice kitchen: which tile the bouncing arrow points at. */
  guide?: (v: Kitchen) => TileKey | null;
}

const STEP_MS = 1000 / 60;

export function startEngine(o: EngineOptions): Engine {
  const c = o.content;
  const map = readMap(compactMap(c.map));
  const me = o.net.me.id;
  const overflowKey = key(c.overflowSpot[0], c.overflowSpot[1]);
  const windowTile = map.all('O').map(unkey)[0] ?? null;

  const sync: KitchenSync = createKitchenSync({
    net: o.net, content: c, seed: o.seed, kitchenMs: o.kitchenMs, plan: o.plan, players: o.players, clock: o.clock,
    onRejected: (h) => hint(h),
  });
  sync.ensure();
  const positions = createPositions(o.net);

  // ---- my cook --------------------------------------------------------------
  const myIndex = Math.max(0, o.net.teammates.findIndex((p) => p.id === me));
  const spawn = c.spawns[myIndex % c.spawns.length];
  const pos = { x: spawn[0] + 0.5, y: spawn[1] + 0.5, fx: 0, fy: -1 };
  let target: TileKey | null = null;
  let targetOk = false; // can Grab or Work do something there?
  let shakeUntil = 0;
  let workFrom: { x: number; y: number } | null = null;
  let stopSent = false;
  const keys = new Set<string>();

  // ---- drawing setup --------------------------------------------------------
  const ctx = o.canvas.getContext('2d')!;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let T = 40;
  let staticLayer: HTMLCanvasElement | null = null;
  const resize = (tilePx: number) => {
    T = Math.max(16, Math.floor(tilePx));
    o.canvas.width = Math.round(map.w * T * dpr);
    o.canvas.height = Math.round(map.h * T * dpr);
    o.canvas.style.width = `${map.w * T}px`;
    o.canvas.style.height = `${map.h * T}px`;
    staticLayer = document.createElement('canvas');
    staticLayer.width = o.canvas.width;
    staticLayer.height = o.canvas.height;
    const sctx = staticLayer.getContext('2d')!;
    sctx.scale(dpr, dpr);
    drawStatic(sctx, map, T);
  };

  const joystick = attachJoystick(o.surface, {
    radius: c.joystickRadius,
    deadZone: 0.15,
    canStart: o.inMoveZone,
  });

  // ---- messages to React ------------------------------------------------------
  let lastButtons = '';
  let lastHud = '';
  let seenLog = -1;
  let mood: AuntieMood = 'calm';
  let moodUntil = 0;
  const popups: { text: string; color: string; x: number; y: number; born: number }[] = [];

  function hint(h: HintCode) {
    shakeUntil = performance.now() + 350;
    o.onHint(c.text.hints[h] ?? '');
  }

  const verbText = (p: GrabPlan) => {
    if (p.hint || p.verb === 'none') return c.text.verbs.none;
    const what = p.what ? c.text.names[p.what] : '';
    return c.text.verbs[p.verb].replace('{what}', what);
  };

  const pick = (lines: string[], n: number) => lines[n % lines.length];

  function readLog(k: Kitchen) {
    if (seenLog < 0) { seenLog = k.logN; return; } // don't replay old events after a reload
    for (const e of k.log as LogEntry[]) {
      if (e.n <= seenLog) continue;
      seenLog = e.n;
      const [wx, wy] = windowTile ?? [map.w - 1, 0];
      const now = performance.now();
      if (e.kind === 'served') {
        popups.push({ text: `+${e.pts}`, color: '#1e8c4e', x: wx + 0.5, y: wy + 0.2, born: now });
        const f = e.tip / Math.max(1, c.tipMax);
        const lines = f >= 0.7 ? c.auntie.fast : f >= 0.3 ? c.auntie.ok : c.auntie.slow;
        mood = f >= 0.3 ? 'happy' : 'cross';
        o.onAuntie(pick(lines, e.n), mood);
      } else if (e.kind === 'burnt') {
        // Too long in the cooker: the food is gone, the cooker is free again.
        const [px, py] = unkey(e.tile ?? key(wx, wy));
        popups.push({ text: c.text.burnt, color: '#5a4a40', x: px + 0.5, y: py + 0.2, born: now });
        mood = 'cross';
        o.onAuntie(pick(c.auntie.burnt, e.n), mood);
      } else {
        if (e.pts) popups.push({ text: `−${e.pts}`, color: '#d62f3a', x: wx + 0.5, y: wy + 0.2, born: now });
        mood = 'cross';
        o.onAuntie(pick(c.auntie.missed, e.n), mood);
      }
      moodUntil = now + 2500;
    }
  }
  // ---- actions --------------------------------------------------------------
  const act = (a: MyAction) => {
    const r = sync.act(a);
    if (!r.ok && r.hint) hint(r.hint);
    return r.ok;
  };
  const grab = () => {
    if (o.clock() < 0) return;
    if (!target) { hint('nothingHere'); return; }
    const v = sync.view(o.clock());
    const h = v && target ? planGrab(v, me, target, o.clock()).hint : undefined;
    if (h === 'notOrdered' || h === 'plainServe') o.onAuntie(pick(c.auntie.wrong, Date.now()), 'cross');
    act({ type: 'grab', tile: target });
  };
  const work = () => {
    if (o.clock() < 0) return;
    if (!target) { hint('nothingToWork'); return; }
    const v = sync.view(o.clock());
    if (v && workingAt(v, me) === target) return; // already on it
    if (act({ type: 'work', tile: target })) { workFrom = { x: pos.x, y: pos.y }; stopSent = false; }
  };

  const onKey = (e: KeyboardEvent, down: boolean) => {
    if ((e.target as Element | null)?.closest?.('input, select, textarea')) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
      if (down) keys.add(k); else keys.delete(k);
      e.preventDefault();
    }
    if (down && !e.repeat && (k === ' ' || k === 'j')) { grab(); e.preventDefault(); }
    if (down && !e.repeat && (k === 'e' || k === 'k')) { work(); e.preventDefault(); }
  };
  const kd = (e: KeyboardEvent) => onKey(e, true);
  const ku = (e: KeyboardEvent) => onKey(e, false);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);

  // ---- offline teammates: put their things down after 5 s ----------------------
  const offlineSince = new Map<string, number>();
  const dropTried = new Map<string, number>();
  const checkOffline = (v: Kitchen) => {
    const now = performance.now();
    const team = o.net.teammates;
    const ids = new Set([...Object.keys(v.held), ...Object.keys(v.tiles).map((k) => v.tiles[k].by).filter(Boolean) as string[]]);
    for (const id of ids) {
      if (id === me) continue;
      const p = team.find((t) => t.id === id);
      const online = p ? p.connected : false;
      if (online) { offlineSince.delete(id); continue; }
      if (!offlineSince.has(id)) offlineSince.set(id, now);
      if (now - offlineSince.get(id)! < 5000) continue;
      if (now - (dropTried.get(id) ?? 0) < 3000) continue;
      dropTried.set(id, now);
      const last = positions.last(id);
      const near = last ? key(Math.floor(last.x), Math.floor(last.y)) : overflowKey;
      sync.dropFor(id, near);
    }
  };
  let lastOfflineCheck = 0;

  // ---- update step ----------------------------------------------------------
  const step = (dt: number) => {
    const now = o.clock();
    const s: Stick = joystick.stick;
    let mx = s.x, my = s.y;
    if (keys.size) {
      mx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
      my = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0);
      const l = Math.hypot(mx, my) || 1;
      mx /= l; my /= l;
    }
    const playing = now >= 0 && now < o.kitchenMs;
    const mag = Math.hypot(mx, my);
    const moving = playing && mag > 0.05;
    if (moving) {
      const sp = (c.moveSpeed * dt) / 1000;
      const n = moveIn(map, pos.x, pos.y, mx * sp, my * sp);
      pos.x = n.x;
      pos.y = n.y;
      pos.fx = mx / mag;
      pos.fy = my / mag;
    }
    positions.update(pos, moving);

    const v = sync.view(now);
    const hasFloor = !!v && v.floor.length > 0;
    target = facingTile(map, pos.x, pos.y, pos.fx, pos.fy, hasFloor ? overflowKey : null);
    if (!v) return;

    // Walking away pauses work (progress is saved in the kitchen).
    const w = workingAt(v, me);
    if (!w) { stopSent = false; workFrom = null; }
    else if (!stopSent && (w !== target || (workFrom && Math.hypot(pos.x - workFrom.x, pos.y - workFrom.y) > 0.3))) {
      stopSent = true;
      sync.act({ type: 'stopWork' });
    }

    // Button labels (only sent to React when they change).
    let grabLabel = c.text.verbs.none, grabOk = false, workLabel = c.text.work.none, workIcon = c.text.workIcons.none, workOk = false, workP = 0;
    if (target && playing) {
      const g = planGrab(v, me, target, now);
      grabLabel = verbText(g);
      grabOk = !g.hint;
      const wk = planWork(v, me, target);
      workLabel = c.text.work[wk.code];
      workIcon = c.text.workIcons[wk.code];
      workOk = !wk.hint;
      workP = workProgress(v.cfg, mapOf(v).type(target), v.tiles[target], now);
    }
    targetOk = grabOk || workOk;
    const working = w != null && w === target;
    const b: ButtonsUi = { grabLabel, grabOk, workLabel, workIcon, workOk, workP: Math.round(workP * 20) / 20, working };
    const bs = JSON.stringify(b);
    if (bs !== lastButtons) { lastButtons = bs; o.onButtons(b); }

    readLog(v);
    const pnow = performance.now();
    if (pnow - lastOfflineCheck > 1000) { lastOfflineCheck = pnow; checkOffline(v); }
  };

  // ---- drawing --------------------------------------------------------------
  const render = (pnow: number) => {
    const now = o.clock();
    const v = sync.view(now);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (staticLayer) ctx.drawImage(staticLayer, 0, 0, map.w * T, map.h * T);
    o.onStick?.(joystick.stick);

    // HUD (tickets, score): React re-renders at most ~5 times a second.
    const hud: HudUi = v
      ? { orders: v.orders, points: v.points, served: v.served, missed: v.missed, now: Math.floor(now / 200) * 200, endAt: v.cfg.endAt, players: v.players, ready: true }
      : { orders: [], points: 0, served: 0, missed: 0, now: Math.floor(now / 200) * 200, endAt: o.kitchenMs, players: o.players(), ready: false };
    const hs = `${hud.now}|${hud.points}|${hud.orders.map((x) => x.id).join(',')}|${hud.ready}`;
    if (hs !== lastHud) { lastHud = hs; o.onHud(hud); }

    if (mood !== 'calm' && pnow > moodUntil) mood = 'calm';
    if (windowTile) drawAuntie(ctx, windowTile[0] * T, windowTile[1] * T, T, mood, pnow);
    if (!v) return;
    const m = mapOf(v);
    const S = T * 0.62;

    // Things on stations.
    for (const k of Object.keys(v.tiles)) {
      const [x, y] = unkey(k);
      const it = v.tiles[k];
      drawItem(ctx, it, x * T + T / 2, itemY(y * T, T), S);
      const p = workProgress(v.cfg, m.type(k), it, now);
      if (p > 0) drawWorkBar(ctx, x * T, y * T, T, p, it.by != null);
    }
    // Clean plates on the stack, dirty plates waiting to be washed (with a count).
    for (const k of m.all('L')) { const [x, y] = unkey(k); drawStack(ctx, x * T, y * T, T, v.plates, false); }
    for (const k of m.all('R')) { const [x, y] = unkey(k); drawStack(ctx, x * T, y * T, T, v.dirty, true); }
    for (const k of m.all('P')) {
      const [x, y] = unkey(k);
      const pot = v.pots[k];
      let look = null as null | 'cooking' | 'ready' | 'warn';
      let p = 0;
      if (pot) {
        const st = potStage(v.cfg, pot, now);
        look = st.stage === 'ready' && st.leftMs <= c.warnMs ? 'warn' : st.stage;
        p = st.p;
      }
      drawPot(ctx, x * T + T / 2, itemY(y * T, T), T, pot, look, p, pnow);
    }
    if (v.floor.length) {
      const [x, y] = unkey(v.cfg.overflow);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#3b2a20';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x * T + T / 2, y * T + T / 2, T * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      v.floor.forEach((it, i) => drawItem(ctx, it, x * T + T / 2 + i * 4, y * T + T / 2 - i * 4, S));
    }

    // Highlight the tile I face.
    if (target && now >= 0 && now < o.kitchenMs) {
      const [tx, ty] = unkey(target);
      drawHighlight(ctx, tx * T, ty * T, T, pnow, targetOk);
    }
    // Practice: a big bouncing arrow over the next station.
    const g = o.guide?.(v);
    if (g) {
      const [gx, gy] = unkey(g);
      drawGuideArrow(ctx, gx * T, gy * T, T, pnow);
    }

    // Cooks, back to front.
    const team = o.net.teammates;
    const cooks: Parameters<typeof drawCook>[1][] = [];
    const others = positions.others();
    team.forEach((p, i) => {
      const isMe = p.id === me;
      const q = isMe ? pos : others.get(p.id);
      if (!q) return;
      const w = workingAt(v, p.id);
      cooks.push({
        x: q.x * T, y: q.y * T, fx: q.fx, fy: q.fy, T,
        color: c.playerColors[i % c.playerColors.length], icon: c.playerIcons[i % c.playerIcons.length],
        name: p.name, me: isMe, held: v.held[p.id],
        shake: isMe && pnow < shakeUntil ? Math.sin(pnow / 25) * 4 : 0,
        working: w != null, offline: !p.connected,
      });
    });
    cooks.sort((a, b) => a.y - b.y);
    for (const ck of cooks) drawCook(ctx, ck, pnow);

    // Floating "+25" / "−10".
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      const age = (pnow - p.born) / 1300;
      if (age >= 1) { popups.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = 1 - age * age;
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      const y = (p.y - age * 0.9) * T;
      const half = ctx.measureText(p.text).width / 2 + 3;
      const x = Math.max(half, Math.min(p.x * T, map.w * T - half));
      ctx.strokeText(p.text, x, y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, x, y);
      ctx.restore();
    }
  };

  resize(T);
  const loop = startLoop({ stepMs: STEP_MS, step, render });

  return {
    grab, work, resize,
    fps: () => loop.fps(),
    view: () => sync.view(o.clock()),
    devAct: (a) => { act(a); },
    me: () => ({ x: pos.x, y: pos.y, target }),
    stop() {
      loop.stop();
      joystick.destroy();
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      sync.dispose();
      positions.dispose();
    },
  };
}
