// Small shared pieces: a photo with a "📷 TODO" fallback, the waiting list, a
// helper that keeps a text box above the phone keyboard, and the round's CSS.
// The look (cards, answer boxes, Check, Clear stage, celebration) matches the
// other side stops (New Faces, Newcomers, Secret Angel): same sizes and colours.
import { useState, type CSSProperties, type FocusEvent } from 'react';
import type { NetPlayer } from '../types';

/** A rounded, cropped photo. If the file is missing, a placeholder card with the file name. */
export function Photo({ src, alt, style }: { src: string; alt: string; style?: CSSProperties }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const box: CSSProperties = { width: '100%', aspectRatio: '1', borderRadius: 14, border: '3px solid var(--ink)', ...style };
  if (failedSrc === src) {
    return (
      <div role="img" aria-label={alt} style={{ ...box, background: '#fff6e8', display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', textAlign: 'center', padding: 6, fontSize: 16, overflowWrap: 'anywhere' }}>
        <div style={{ fontSize: 28 }} aria-hidden>📷</div>
        <strong>TODO</strong>
        <span>{src.split('/').pop()}</span>
      </div>
    );
  }
  return <img src={src} alt={alt} draggable={false} onError={() => setFailedSrc(src)}
    style={{ ...box, objectFit: 'cover', objectPosition: 'center 30%', display: 'block', background: '#fff' }} />;
}

/** "✅ Stage cleared!" + who the team is still waiting for (status in words + icons, not colour). */
export function WaitingCard({ title, waiting, online, doneIds }: { title: string; waiting: string; online: NetPlayer[]; doneIds: string[] }) {
  return (
    <div className="bb-card bb-wait" role="status">
      <div style={{ fontSize: 20, fontWeight: 900 }}>{title}</div>
      <div>{waiting} ({doneIds.length}/{online.length})</div>
      <div className="bb-names">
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

export const css = `
.bb-root { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain;
  padding: 12px max(12px, env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
  background: linear-gradient(#ffe9f1, #e3f2ff); color: var(--ink); font-size: 18px; line-height: 1.35; }
.bb-col { width: 100%; max-width: 480px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.bb-tag { align-self: center; padding: 4px 14px; border-radius: 999px; background: #ffc7da; border: 2px solid var(--ink);
  font-weight: 900; font-size: 16px; }
.bb-q { margin: 0; font-size: 22px; font-weight: 900; line-height: 1.25; text-align: center; }
.bb-card { background: #fff; border: 3px solid var(--ink); border-radius: 18px; padding: 12px; box-shadow: 0 4px 0 var(--ink); }
.bb-card.done { background: #e4f9ea; }
.bb-pair { display: flex; gap: 10px; align-items: stretch; }
.bb-box { flex: 1; min-width: 0; padding: 8px; display: flex; flex-direction: column; gap: 8px; }
.bb-input { width: 100%; min-width: 0; min-height: 52px; font-size: 18px; color: #111; padding: 8px 10px; }
.bb-check { width: 100%; min-height: 52px; font-size: 18px; padding: 8px 10px; }
.bb-hint-btn { width: 100%; min-height: 48px; font-size: 16px; padding: 6px 8px; }
.bb-hint { padding: 6px 8px; border-radius: 12px; background: #fff4b8; border: 2px dashed var(--ink); font-size: 16px; font-weight: 700;
  text-align: center; overflow-wrap: anywhere; }
.bb-msg { padding: 6px 8px; border-radius: 12px; background: #ffe6e6; border: 2px solid var(--bad); font-size: 16px; font-weight: 800;
  text-align: center; overflow-wrap: anywhere; }
.bb-badge { position: absolute; top: 6px; right: 6px; width: 40px; height: 40px; border-radius: 999px; background: #7fe0a0;
  border: 3px solid var(--ink); display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 900; }
.bb-name { text-align: center; font-size: 22px; font-weight: 900; overflow-wrap: anywhere; }
.bb-by { text-align: center; font-size: 16px; opacity: 0.8; overflow-wrap: anywhere; }
.bb-win { background: #fff4b8; text-align: center; font-size: 22px; font-weight: 900; }
.bb-go { width: 100%; min-height: 64px; font-size: 20px; font-weight: 900; background: #7fe0a0; }
.bb-wait { text-align: center; display: flex; flex-direction: column; gap: 4px; }
.bb-names { display: flex; flex-wrap: wrap; gap: 2px 12px; justify-content: center; }
.bb-timeup { text-align: center; font-size: 22px; font-weight: 900; }
.bb-pop { animation: bb-pop 0.6s ease-out; }
@keyframes bb-pop { 0% { transform: scale(0.7); } 60% { transform: scale(1.06); } 100% { transform: scale(1); } }
.bb-msg { animation: bb-shake 0.35s; }
@keyframes bb-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@media (prefers-reduced-motion: reduce) { .bb-pop, .bb-msg { animation: none; } }
`;
