// Small shared pieces: the pixel-art sunglasses, the photo with the glasses on it, and the round's CSS.
import { useState, type CSSProperties, type FocusEvent, type ReactNode } from 'react';
import type { NetPlayer } from '../types';
import type { GlassesSpot } from './content';

// The sunglasses, one character per square pixel: # = black, w = white shine, . = empty.
// Original pixel art in the "deal with it" style.
const PIXELS = [
  '######################',
  '###ww#####..###ww#####',
  '.#ww#####....#ww#####.',
  '..######......######..',
];
const W = PIXELS[0].length;
const H = PIXELS.length;

/** Pixel sunglasses as an SVG of squares. Scales to its container's width. */
export function PixelGlasses({ style }: { style?: CSSProperties }) {
  const squares: { x: number; y: number; fill: string }[] = [];
  PIXELS.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '#') squares.push({ x, y, fill: '#000' });
    if (ch === 'w') squares.push({ x, y, fill: '#fff' });
  }));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" aria-hidden style={{ display: 'block', width: '100%', height: 'auto', ...style }}>
      {/* 1.02 overlap hides hairline gaps between squares */}
      {squares.map((s) => <rect key={`${s.x}-${s.y}`} x={s.x} y={s.y} width={1.02} height={1.02} fill={s.fill} />)}
    </svg>
  );
}

/**
 * The photo (full width) with the glasses on the face at `spot`.
 * `flying` = play the spin-in (lasts flyMs); otherwise the glasses are already on.
 * `children` are drawn on top (e.g. a caption). `showGlasses` = false hides them (before the answer). Missing photo -> "📷 TODO" card, glasses in its middle.
 */
export function GlassesPhoto({ src, alt, aspect, spot, spotNoPhoto, showGlasses, flying, flyMs = 3500, spins = 2, children }: {
  src: string; alt: string; aspect: number; spot: GlassesSpot; spotNoPhoto: GlassesSpot;
  showGlasses: boolean; flying?: boolean; flyMs?: number; spins?: number; children?: ReactNode;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;
  const at = failed ? spotNoPhoto : spot;
  const box: CSSProperties = { position: 'relative', width: '100%', aspectRatio: String(aspect), borderRadius: 18, border: '3px solid var(--ink)', boxShadow: '0 4px 0 var(--ink)', overflow: 'hidden', background: '#ece6f5' };
  const glassesStyle = {
    position: 'absolute', left: `${at.x}%`, top: `${at.y}%`, width: `${at.width}%`,
    transform: `translate(-50%, -50%) rotate(${at.rotate}deg)`,
    '--rot': `${at.rotate}deg`, '--spin': `${-360 * spins}deg`,
    animationDuration: `${flyMs}ms`,
    filter: 'drop-shadow(0 1px 1px rgba(255,255,255,0.5))',
  } as CSSProperties;

  return (
    <div style={box}>
      {failed ? (
        <div role="img" aria-label={alt} style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', textAlign: 'center', padding: 6, fontSize: 18, overflowWrap: 'anywhere' }}>
          <div style={{ fontSize: 32 }} aria-hidden>📷</div>
          <strong>TODO: {src.split('/').pop()}</strong>
        </div>
      ) : (
        <img src={src} alt={alt} onError={() => setFailedSrc(src)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      )}
      {showGlasses && (
        <div className={flying ? 'sa-fly' : undefined} style={glassesStyle}>
          <PixelGlasses />
        </div>
      )}
      {children}
    </div>
  );
}

/** "✅ Ready for the overview!" + who the team is still waiting for (status in words + icons, not colour). */
export function WaitingCard({ title, waiting, online, doneIds }: { title: string; waiting: string; online: NetPlayer[]; doneIds: string[] }) {
  return (
    <div className="sa-card sa-wait" role="status">
      <div style={{ fontSize: 20, fontWeight: 900 }}>{title}</div>
      <div>{waiting} ({doneIds.length}/{online.length})</div>
      <div className="sa-names">
        {online.map((m) => <span key={m.id}>{doneIds.includes(m.id) ? '✅' : '⏳'} {m.name}</span>)}
      </div>
    </div>
  );
}

/** On a phone the keyboard covers the bottom half: scroll the focused text box to the middle once it is up. */
export function keepAboveKeyboard(e: FocusEvent<HTMLElement>) {
  const el = e.currentTarget;
  setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
}

// The look (cards, answer box, Check, the big button, celebration) matches the
// other side stops (New Faces, Babies, Newcomers): same sizes and colours.
export const css = `
.sa-root { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; container-type: size;
  padding: 12px max(12px, env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
  background: linear-gradient(#ece3ff, #ffeedd); color: var(--ink); font-size: 18px; line-height: 1.35; }
.sa-col { width: 100%; max-width: 480px; min-height: 100%; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.sa-col.center { justify-content: center; }
.sa-tag { align-self: center; padding: 4px 14px; border-radius: 999px; background: #d9c8ff; border: 2px solid var(--ink);
  font-weight: 900; font-size: 16px; }
.sa-q { margin: 0; font-size: 22px; font-weight: 900; line-height: 1.25; text-align: center; }
.sa-card { background: #fff; border: 3px solid var(--ink); border-radius: 18px; padding: 12px; box-shadow: 0 4px 0 var(--ink); }
.sa-input { width: 100%; min-width: 0; min-height: 52px; font-size: 18px; color: #111; padding: 8px 10px; }
.sa-check { width: 100%; min-height: 52px; font-size: 18px; padding: 8px 10px; }
.sa-msg { padding: 6px 8px; border-radius: 12px; background: #ffe6e6; border: 2px solid var(--bad); font-size: 16px; font-weight: 800;
  text-align: center; overflow-wrap: anywhere; }
/* The photo: as wide as the column, but short enough that the caption and button fit under it on a phone. */
.sa-photo { width: 100%; margin: 0 auto; }
.sa-caption { text-align: center; font-size: 24px; font-weight: 900; line-height: 1.2; }
.sa-by { text-align: center; font-size: 16px; opacity: 0.8; }
.sa-go { width: 100%; min-height: 64px; font-size: 20px; font-weight: 900; background: #7fe0a0; }
.sa-wait { text-align: center; display: flex; flex-direction: column; gap: 4px; }
.sa-names { display: flex; flex-wrap: wrap; gap: 2px 12px; justify-content: center; }
.sa-timeup { text-align: center; font-size: 22px; font-weight: 900; }
/* The glasses slide in from off the left edge, spinning, and slow right down as they land. */
.sa-fly { animation-name: sa-fly; animation-timing-function: cubic-bezier(0.15, 0.6, 0.25, 1); animation-fill-mode: both; }
@keyframes sa-fly {
  from { transform: translate(-50%, -50%) translateX(-110vw) rotate(calc(var(--rot) + var(--spin))) scale(1.6); }
  to   { transform: translate(-50%, -50%) rotate(var(--rot)) scale(1); }
}
.sa-pop { animation: sa-pop 0.6s ease-out; }
@keyframes sa-pop { 0% { transform: scale(0.6); } 60% { transform: scale(1.1); } 100% { transform: scale(1); } }
.sa-msg { animation: sa-shake 0.35s; }
@keyframes sa-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@media (prefers-reduced-motion: reduce) { .sa-fly, .sa-pop, .sa-msg { animation: none; } }
`;
