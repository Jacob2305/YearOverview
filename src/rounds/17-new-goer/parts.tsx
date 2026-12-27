// Small shared pieces: the photo (with a placeholder if it is missing), the team's
// waiting line, keeping the answer box above the phone keyboard, and the round's CSS.
import { useState, type FocusEvent } from 'react';
import type { PlayerRow } from './logic';

/** The photo, or a friendly "📷 Photo coming soon" card if it fails to load (never a broken image). */
export function Photo({ src, alt, aspect, soon }: { src: string; alt: string; aspect: number; soon: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;
  return (
    <div className="ng-photo-box" style={{ aspectRatio: String(aspect) }}>
      {failed ? (
        <div role="img" aria-label={alt} className="ng-soon">
          <div style={{ fontSize: 40 }} aria-hidden>📷</div>
          <strong>{soon}</strong>
        </div>
      ) : (
        <img src={src} alt={alt} onError={() => setFailedSrc(src)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      )}
    </div>
  );
}

/** "Waiting for your team… (2/4 done)" + every name with ✅ / ⏳ (icons + words, not colour alone). */
export function WaitingLine({ waiting, rows }: { waiting: string; rows: PlayerRow[] }) {
  const done = rows.filter((r) => r.stage === 'done').length;
  return (
    <div className="ng-card ng-wait" role="status">
      <div>{waiting} ({done}/{rows.length} done)</div>
      <div className="ng-names">
        {rows.map((r) => <span key={r.id}>{r.stage === 'done' ? '✅' : '⏳'} {r.name}{r.stage === 'done' ? ' (done)' : ''}</span>)}
      </div>
    </div>
  );
}

/** On a phone the keyboard covers the bottom half: scroll the focused text box to the middle once it is up. */
export function keepAboveKeyboard(e: FocusEvent<HTMLElement>) {
  const el = e.currentTarget;
  setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
}

// The look (cards, answer box, Check, big buttons) matches the other side stops
// (New Faces, Babies, Newcomers, Secret Angel): same sizes and colours.
export const css = `
.ng-root { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; container-type: size;
  padding: 12px max(12px, env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
  background: linear-gradient(#ffe9d6, #e3f0ff); color: var(--ink); font-size: 18px; line-height: 1.35; }
.ng-col { width: 100%; max-width: 480px; min-height: 100%; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.ng-col.center { justify-content: center; }
.ng-tag { align-self: center; padding: 4px 14px; border-radius: 999px; background: #ffd8b0; border: 2px solid var(--ink);
  font-weight: 900; font-size: 16px; text-align: center; }
.ng-q { margin: 0; font-size: 22px; font-weight: 900; line-height: 1.25; text-align: center; }
.ng-card { background: #fff; border: 3px solid var(--ink); border-radius: 18px; padding: 12px; box-shadow: 0 4px 0 var(--ink); }
.ng-stack { display: flex; flex-direction: column; gap: 10px; }
.ng-input { width: 100%; min-width: 0; min-height: 52px; font-size: 18px; color: #111; padding: 8px 10px; }
.ng-check { width: 100%; min-height: 52px; font-size: 18px; padding: 8px 10px; }
.ng-msg { padding: 6px 8px; border-radius: 12px; background: #ffe6e6; border: 2px solid var(--bad); font-size: 16px; font-weight: 800;
  text-align: center; overflow-wrap: anywhere; animation: ng-shake 0.35s; }
.ng-right { text-align: center; font-size: 30px; font-weight: 900; }
.ng-choices { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.ng-choice { min-height: 72px; font-size: 22px; font-weight: 900; }
/* The photo: as wide as the column, but short enough that the text and button fit under it on a phone. */
.ng-photo { margin: 0 auto; }
.ng-photo-box { position: relative; width: 100%; border-radius: 18px; border: 3px solid var(--ink); box-shadow: 0 4px 0 var(--ink);
  overflow: hidden; background: #ece6f5; }
.ng-soon { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center; padding: 6px; font-size: 18px; gap: 4px; }
.ng-says { text-align: center; font-size: 21px; font-weight: 900; line-height: 1.3; }
.ng-go { width: 100%; min-height: 64px; font-size: 20px; font-weight: 900; background: #7fe0a0; }
.ng-wait { text-align: center; display: flex; flex-direction: column; gap: 4px; font-size: 16px; }
.ng-names { display: flex; flex-wrap: wrap; gap: 2px 12px; justify-content: center; }
.ng-timeup { text-align: center; font-size: 22px; font-weight: 900; }
.ng-pop { animation: ng-pop 0.6s ease-out; }
@keyframes ng-pop { 0% { transform: scale(0.6); } 60% { transform: scale(1.1); } 100% { transform: scale(1); } }
@keyframes ng-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@media (prefers-reduced-motion: reduce) { .ng-pop, .ng-msg { animation: none; } }
`;
