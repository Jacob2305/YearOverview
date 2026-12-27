// The bowling lane: draws the lane, the ball and the pins on a canvas, takes
// the pull-back (or swipe-up) gesture and runs the physics from logic/bowling.
// It knows nothing about frames or scores: it reports each finished roll.
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import type { LaneSettings } from './content';
import { useAnimationFrame } from '../../ui/hooks';
import { pitY, startRoll, step, STEP, throwFromDrag, knockedIds, standingIds, pinSpot, type Roll, type Throw } from './logic/bowling';
import { drawFallbackPin, type PinSprite } from './pinArt';

const PULL_MAX_PX = 150; // a pull this long = full power
const PULL_MIN_PX = 24; // shorter drags are ignored (a tap)

export interface LaneProps {
  lane: LaneSettings;
  sprite: PinSprite | null;
  pinHeightPx: number;
  standing: readonly number[]; // pins on the deck before this roll
  rollKey: string | number; // change it to reset the deck to `standing`
  canThrow: boolean;
  paused: boolean;
  /** Display speed (1 = real time, 0.75 = a little slow motion). Does not change the result. */
  playSpeed?: number;
  onThrow?: () => void;
  onRolled: (knocked: number[], standingAfter: number[], gutter: boolean) => void;
}

export function Lane({ lane, sprite, pinHeightPx, standing, rollKey, canThrow, paused, playSpeed = 1, onThrow, onRolled }: LaneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const roll = useRef<Roll | null>(null);
  const rolledFor = useRef<string | number | null>(null);
  const acc = useRef(0);
  const drag = useRef<{ x0: number; y0: number; x: number; y: number; id: number } | null>(null);
  const cb = useRef(onRolled);
  cb.current = onRolled;

  // A fresh deck whenever rollKey changes.
  useEffect(() => {
    roll.current = startRoll(lane, standing, { angle: 0, speed: 0 });
    roll.current.done = true; // nothing moving yet
    rolledFor.current = null;
    drag.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollKey]);

  const isReady = () => canThrow && rolledFor.current !== rollKey;

  const throwBall = (th: Throw) => {
    if (rolledFor.current === rollKey) return;
    rolledFor.current = rollKey;
    roll.current = startRoll(lane, standing, th);
    acc.current = 0;
    onThrow?.();
  };

  // ---- the gesture: pull back and let go (slingshot), or swipe up ----
  const dragThrow = (d: { x0: number; y0: number; x: number; y: number }) => {
    const dx = d.x - d.x0, dy = d.y - d.y0;
    const len = Math.hypot(dx, dy);
    if (len < PULL_MIN_PX) return null;
    // Pulled down = throw the other way; swiped up = throw that way.
    const tx = dy > 0 ? -dx : dx, ty = dy > 0 ? -dy : dy; // screen vector of the throw (ty < 0 = up the lane)
    const angle = Math.atan2(tx, -ty);
    return throwFromDrag(lane, angle, len / PULL_MAX_PX);
  };
  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isReady() || paused) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (d && d.id === e.pointerId) { d.x = e.clientX; d.y = e.clientY; }
  };
  const onUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!isReady() || paused) return;
    const th = dragThrow(d);
    if (th) throwBall(th);
  };

  // ---- physics + drawing every frame ----
  useAnimationFrame(true, (dt) => {
    const r = roll.current;
    if (r && !r.done && !paused && rolledFor.current === rollKey) {
      acc.current += dt * playSpeed;
      while (acc.current >= STEP && !r.done) { step(lane, r); acc.current -= STEP; }
      if (r.done) cb.current(knockedIds(r), standingIds(r), r.ball.gutter);
    }
    draw();
  });

  const draw = () => {
    const cv = canvasRef.current;
    const r = roll.current;
    if (!cv || !r) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Simple perspective: far end is narrower and higher up.
    const yNear = -14, yFar = pitY(lane) + 10;
    const top = 28, bottom = H - 34;
    const sNear = (W * 0.46) / lane.wallHalf, shrink = 0.4;
    // 0 at the near end, 1 at the far end; the power gives the pin deck more room than the empty lane.
    const tOf = (y: number) => Math.pow(Math.max(0, (y - yNear) / (yFar - yNear)), 1.6);
    const sc = (y: number) => sNear * (1 - shrink * tOf(y));
    const P = (x: number, y: number) => ({ x: W / 2 + x * sc(y), y: bottom - (bottom - top) * tOf(y) });

    const quad = (half: number, y0: number, y1: number, fill: string) => {
      const a = P(-half, y0), b = P(half, y0), cc = P(half, y1), d = P(-half, y1);
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(cc.x, cc.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
    };
    quad(lane.wallHalf + 2, yNear, yFar, '#3b2a20'); // walls
    quad(lane.wallHalf, yNear, yFar, '#6f7f8c'); // gutters
    quad(lane.laneHalf, yNear, yFar, '#e9b872'); // lane
    // wood boards
    ctx.strokeStyle = 'rgba(140, 85, 30, 0.25)';
    ctx.lineWidth = 1;
    for (let x = -lane.laneHalf + 3.5; x < lane.laneHalf; x += 3.5) {
      const a = P(x, yNear), b = P(x, yFar);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    quad(lane.wallHalf + 2, pitY(lane), yFar, '#2b2118'); // the pit
    // aiming arrows on the lane
    ctx.fillStyle = 'rgba(120, 50, 20, 0.55)';
    for (const ax of [-10, -5, 0, 5, 10]) {
      const p = P(ax, 70 - Math.abs(ax)), s = sc(70) * 1.6;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 1.6); ctx.lineTo(p.x - s, p.y + s); ctx.lineTo(p.x + s, p.y + s); ctx.closePath(); ctx.fill();
    }
    // pin spots (where the pins were)
    ctx.fillStyle = 'rgba(90, 50, 20, 0.35)';
    for (const id of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const s = pinSpot(lane, id), p = P(s.x, s.y);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 2.4 * sc(s.y), 1.2 * sc(s.y), 0, 0, Math.PI * 2); ctx.fill();
    }

    // Draw far things first so near ones overlap them.
    const things: { y: number; draw: () => void }[] = [];
    const sFar = sc(lane.headY);
    for (const pin of r.pins) {
      if (pin.gone) continue;
      things.push({
        y: pin.y,
        draw: () => {
          const p = P(pin.x, pin.y);
          const h = pinHeightPx * (sc(pin.y) / sFar);
          const fall = pin.down ? Math.min(1, pin.fallT / 0.25) : 0;
          const lean = pin.down ? (pin.spin >= 0 ? 1 : -1) * fall * (Math.PI / 2) : Math.sin(r.t * 40) * pin.wobble * 0.25;
          ctx.save();
          // shadow
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath(); ctx.ellipse(p.x, p.y, h * 0.18, h * 0.06, 0, 0, Math.PI * 2); ctx.fill();
          ctx.translate(p.x, p.y);
          ctx.rotate(lean);
          if (pin.down) ctx.globalAlpha = 1 - 0.5 * Math.min(1, pin.fallT / 1.5);
          if (sprite) {
            const w = h * (sprite.width / sprite.height);
            ctx.drawImage(sprite, -w / 2, -h, w, h);
          } else drawFallbackPin(ctx, h);
          ctx.restore();
        },
      });
    }
    const b = r.ball;
    if (!b.gone) {
      things.push({
        y: b.y,
        draw: () => {
          const p = P(b.x, b.y), rad = lane.ballRadius * sc(b.y) * 1.15;
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath(); ctx.ellipse(p.x, p.y + rad * 0.3, rad, rad * 0.45, 0, 0, Math.PI * 2); ctx.fill();
          const g = ctx.createRadialGradient(p.x - rad * 0.3, p.y - rad * 1.2, rad * 0.1, p.x, p.y - rad * 0.8, rad);
          g.addColorStop(0, '#9ad0ff'); g.addColorStop(1, '#1d4fa0');
          ctx.fillStyle = g;
          ctx.strokeStyle = '#0b1d40'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(p.x, p.y - rad * 0.8, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          // finger holes
          ctx.fillStyle = '#0b1d40';
          for (const [hx, hy] of [[-0.25, -1.15], [0.2, -1.2], [0, -0.85]]) {
            ctx.beginPath(); ctx.arc(p.x + hx * rad, p.y + hy * rad, rad * 0.12, 0, Math.PI * 2); ctx.fill();
          }
        },
      });
    }
    things.sort((a, z) => z.y - a.y).forEach((t) => t.draw());

    // Aim arrow while dragging.
    const d = drag.current;
    if (d && isReady()) {
      const th = dragThrow(d);
      const from = P(0, 0);
      if (th) {
        const reach = 40 + ((th.speed - lane.minSpeed) / Math.max(1, lane.maxSpeed - lane.minSpeed)) * 90;
        const to = P(Math.sin(th.angle) * reach * 1.4, Math.cos(th.angle) * reach);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 5;
        ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.moveTo(from.x, from.y - 10); ctx.lineTo(to.x, to.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(to.x, to.y, 8, 0, Math.PI * 2); ctx.fill();
      }
    } else if (isReady() && !paused) {
      // A gentle "pull me" pulse under the ball.
      const p = P(0, 0), pulse = 6 + 4 * Math.sin(performance.now() / 200);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y - lane.ballRadius * sc(0), lane.ballRadius * sc(0) * 1.15 + pulse, 0, Math.PI * 2); ctx.stroke();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      aria-label="Bowling lane: pull the ball back and let go"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => { drag.current = null; }}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
    />
  );
}
