// The React parts around the kitchen canvas: order tickets, the star bar and
// the end card. Small pictures reuse the canvas drawings, so the how-to
// pages look exactly like the kitchen.
import { useEffect, useRef } from 'react';
import type { TangYuanContent } from './content';
import type { TileType } from './logic/map';
import { fillingsOf } from './logic/orders';
import { starText, starsFor, type Targets } from './logic/scoring';
import type { Order, RecipeId } from './logic/types';
import { drawBadge, drawDirtyPlate, drawDish, drawFilledDough, drawKneadedDough, drawMashedBeans, drawPlate, drawRawBeans, drawRawDough, drawSesame, type Ctx } from './render/items';
import { drawPot, drawTile } from './render/kitchen';

export const INK = '#3b2a20';

/** A small canvas picture, drawn once. */
export function Pic({ draw, size = 40, title }: { draw: (ctx: Ctx, s: number) => void; size?: number; title?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = size * dpr;
    cv.height = size * dpr;
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    draw(ctx, size);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);
  return <canvas ref={ref} role="img" aria-label={title} style={{ width: size, height: size, display: 'block', flex: 'none' }} />;
}

export const pics = {
  rawDough: (ctx: Ctx, s: number) => drawRawDough(ctx, s / 2, s / 2, s * 0.9),
  kneadedDough: (ctx: Ctx, s: number) => drawKneadedDough(ctx, s / 2, s / 2, s * 0.95),
  rawBeans: (ctx: Ctx, s: number) => drawRawBeans(ctx, s / 2, s / 2, s * 0.95),
  beans: (ctx: Ctx, s: number) => drawMashedBeans(ctx, s / 2, s / 2, s * 0.9),
  plate: (ctx: Ctx, s: number) => drawPlate(ctx, s / 2, s / 2, s * 0.9),
  dirty: (ctx: Ctx, s: number) => drawDirtyPlate(ctx, s / 2, s / 2, s * 0.9),
  plain: (ctx: Ctx, s: number) => drawDish(ctx, s / 2, s * 0.58, s * 0.85, {}),
  sesame: (ctx: Ctx, s: number) => drawSesame(ctx, s / 2, s / 2, s * 0.95),
  filled: (r: RecipeId) => (ctx: Ctx, s: number) => drawFilledDough(ctx, s / 2, s * 0.62, s * 0.9, fillingsOf(r)),
  dish: (r: RecipeId) => (ctx: Ctx, s: number) => drawDish(ctx, s / 2, s * 0.58, s * 0.85, fillingsOf(r)),
  /** Order ticket: a small plate with a BIG filling badge, so red bean / sesame / both are easy to tell apart. */
  ticket: (r: RecipeId) => (ctx: Ctx, s: number) => {
    drawDish(ctx, s / 2, s * 0.68, s * 0.62, fillingsOf(r), false);
    drawBadge(ctx, s / 2, s * 0.24, s * (r === 'double' ? 1.25 : 1.35), fillingsOf(r));
  },
  tile: (t: TileType) => (ctx: Ctx, s: number) => drawTile(ctx, t, 0, 0, s),
  pot: (ctx: Ctx, s: number) => { drawTile(ctx, 'P', 0, 0, s); drawPot(ctx, s / 2, s * 0.42, s, { bean: false, sesame: true, at: 0 }, 'cooking', 0.6, 0); },
  potReady: (ctx: Ctx, s: number) => { drawTile(ctx, 'P', 0, 0, s); drawPot(ctx, s / 2, s * 0.42, s, { bean: false, sesame: true, at: 0 }, 'ready', 0.2, 0); },
};

// ---------------------------------------------------------------------------

export function Tickets({ orders, now, content }: { orders: Order[]; now: number; content: TangYuanContent }) {
  const slots = content.orders.maxOpen;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${slots}, 1fr)`, gap: 4, padding: '4px 4px 0' }}>
      {orders.slice(0, slots).map((o) => {
        const left = Math.max(0, o.until - Math.max(0, now)); // before the kitchen opens, the clock waits at 0
        const f = Math.max(0, Math.min(1, left / Math.max(1, o.until - o.at)));
        const urgent = left <= content.orders.warnMs;
        return (
          <div key={o.id} className={urgent ? 'ty-urgent' : 'ty-ticket'} style={{
            background: '#fffdf6', border: `3px solid ${urgent ? '#d62f3a' : INK}`, borderRadius: 10,
            display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '1px 2px 3px', minWidth: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Pic draw={pics.ticket(o.recipe)} size={36} title={content.text.recipes[o.recipe]} />
              <strong style={{ fontSize: 16 }}>{Math.ceil(left / 1000)}{content.text.sec}</strong>
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
              {content.text.recipes[o.recipe]}
            </div>
            <div style={{ width: '92%', height: 7, borderRadius: 4, background: '#eadfca', border: `1.5px solid ${INK}`, overflow: 'hidden' }}>
              <div style={{ width: `${f * 100}%`, height: '100%', background: urgent ? '#d62f3a' : f < 0.5 ? '#f2a900' : '#27ae60' }} />
            </div>
          </div>
        );
      })}
      {Array.from({ length: Math.max(0, slots - orders.length) }, (_, i) => (
        <div key={`e${i}`} style={{ border: '2px dashed rgba(59,42,32,0.25)', borderRadius: 10, minHeight: 64 }} />
      ))}
    </div>
  );
}

export function StarBar({ points, targets, timeLeftMs }: { points: number; targets: Targets; timeLeftMs: number }) {
  const top = targets[2];
  const f = Math.min(1, points / top);
  const stars = starsFor(points, targets);
  const sec = Math.max(0, Math.ceil(timeLeftMs / 1000));
  const lowTime = sec <= 30;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 6px' }}>
      <strong style={{ fontSize: 16, minWidth: 56 }}>{points}</strong>
      <div style={{ position: 'relative', flex: 1, height: 16, borderRadius: 8, background: '#eadfca', border: `2px solid ${INK}` }}>
        <div style={{ width: `${f * 100}%`, height: '100%', borderRadius: 6, background: stars >= 1 ? '#f2a900' : '#e8a6a0', transition: 'width 0.3s' }} />
        {targets.map((t, i) => (
          <span key={i} style={{
            position: 'absolute', left: `${(t / top) * 100}%`, top: '50%', transform: 'translate(-50%, -50%)',
            fontSize: 18, lineHeight: 1, color: points >= t ? '#ffb800' : '#fff', WebkitTextStroke: `1.5px ${INK}`,
          }}>★</span>
        ))}
      </div>
      <strong className={lowTime ? 'ty-urgent-text' : undefined} style={{ fontSize: 16, minWidth: 46, textAlign: 'right' }}>
        {clock(sec)}
      </strong>
    </div>
  );
}

/** 75 → "1:15" */
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export function EndCard({ content, points, served, missed, targets }: { content: TangYuanContent; points: number; served: number; missed: number; targets: Targets }) {
  const stars = starsFor(points, targets);
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 30, background: 'rgba(255,246,230,0.95)', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 16 }}>
      <div className="card" style={{ maxWidth: 320 }}>
        <h2 style={{ margin: 0 }}>{content.text.timeUp}</h2>
        <div style={{ fontSize: 40, color: '#ffb800', WebkitTextStroke: `1.5px ${INK}`, letterSpacing: 4 }}>{starText(stars)}</div>
        <div style={{ fontSize: 30, fontWeight: 900 }}>{points} {content.text.pts}</div>
        <div style={{ fontSize: 18 }}>{served} {content.text.served} · {missed} {content.text.missed}</div>
        <div style={{ fontSize: 18, fontWeight: 800, marginTop: 6 }}>{stars >= 1 ? content.text.starsApprove : content.text.starsDisappointed}</div>
      </div>
    </div>
  );
}

/** Shared CSS for the round (flashes instead of sounds). */
export const roundCss = `
@keyframes ty-flash { 0%, 100% { transform: translateX(0); background: #fffdf6; } 25% { transform: translateX(-2px); } 50% { background: #ffd6d6; } 75% { transform: translateX(2px); } }
.ty-urgent { animation: ty-flash 0.6s infinite; }
@keyframes ty-blink { 50% { color: #d62f3a; } }
.ty-urgent-text { animation: ty-blink 0.8s infinite; }
@keyframes ty-pop { from { transform: scale(0.6); opacity: 0; } to { transform: scale(1); opacity: 1; } }
.ty-pop { animation: ty-pop 0.18s ease-out; }
.ty-stick { animation: ty-stick 2.4s ease-in-out infinite; }
@keyframes ty-stick { 0%, 60%, 100% { transform: none; } 15% { transform: translateX(14px); } 30% { transform: translateY(-14px); } 45% { transform: translateX(-14px); } }
.ty-btn { border-radius: 50% !important; padding: 0 !important; display: flex; align-items: center; justify-content: center; text-align: center; line-height: 1.05; touch-action: none; }
`;
