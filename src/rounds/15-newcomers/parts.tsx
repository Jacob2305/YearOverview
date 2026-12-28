// Small shared pieces: the avatar (optional photo, emoji fallback), the verse
// with its blank drawn as a box, the waiting list, a helper that keeps a text
// box above the phone keyboard, and the round's CSS.
// The look (cards, answer boxes, Check, Clear stage, celebration) matches the
// other side stops (New Faces, Babies, Secret Angel): same sizes and colours.
import { useState, type FocusEvent } from 'react';
import type { NetPlayer } from '../types';
import type { Newcomer } from './content';

/** A round avatar: the photo if one is set and loads, otherwise the emoji. */
export function Avatar({ person, size = 56, showPhoto }: { person: Newcomer; size?: number | string; showPhoto: boolean }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const box = { width: size, height: size, borderRadius: 999, border: '3px solid var(--ink)', flex: 'none' as const };
  if (showPhoto && person.photo && failedSrc !== person.photo) {
    return <img src={person.photo} alt={person.name} onError={() => setFailedSrc(person.photo!)} style={{ ...box, objectFit: 'cover', display: 'block' }} />;
  }
  // The emoji size sits on an inner span: on the box itself an em size (e.g. "3.2em") would be
  // measured against the bigger emoji font and blow the circle up.
  return (
    <div aria-hidden style={{ ...box, background: showPhoto ? '#fff' : '#ffe27a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ fontSize: typeof size === 'number' ? size * 0.55 : `calc(${size} * 0.55)`, lineHeight: 1 }}>{showPhoto ? person.emoji : '❓'}</span>
    </div>
  );
}

/** The verse text, with each blank (e.g. "____") drawn as a "?" box so it stands out. */
export function VerseText({ text, blank }: { text: string; blank: string }) {
  const parts = text.split(blank);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>{p}{i < parts.length - 1 && <span className="nc-blank" aria-label="blank">?</span>}</span>
      ))}
    </>
  );
}

/** "✅ Stage cleared!" + who the team is still waiting for (status in words + icons, not colour). */
export function WaitingCard({ title, waiting, online, doneIds }: { title: string; waiting: string; online: NetPlayer[]; doneIds: string[] }) {
  return (
    <div className="nc-card nc-wait" role="status">
      <div style={{ fontSize: 20, fontWeight: 900 }}>{title}</div>
      <div>{waiting} ({doneIds.length}/{online.length})</div>
      <div className="nc-names">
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
.nc-root { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain;
  padding: 12px max(12px, env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
  background: linear-gradient(#fff3c9, #e3f2ff); color: var(--ink); font-size: 18px; line-height: 1.35; }
.nc-col { width: 100%; max-width: 480px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.nc-tag { align-self: center; padding: 4px 14px; border-radius: 999px; background: #ffe27a; border: 2px solid var(--ink);
  font-weight: 900; font-size: 16px; }
.nc-q { margin: 0; font-size: 22px; font-weight: 900; line-height: 1.25; text-align: center; }
.nc-count { align-self: center; display: flex; gap: 6px; align-items: center; font-weight: 800; }
.nc-dot { width: 26px; height: 26px; border-radius: 999px; border: 2px solid var(--ink); background: #fff;
  display: inline-flex; align-items: center; justify-content: center; font-size: 15px; font-weight: 900; }
.nc-dot.on { background: #7fe0a0; }
.nc-card { background: #fff; border: 3px solid var(--ink); border-radius: 18px; padding: 12px; box-shadow: 0 4px 0 var(--ink);
  display: flex; flex-direction: column; gap: 10px; }
.nc-card.done { background: #e4f9ea; }
.nc-head { display: flex; gap: 10px; align-items: center; }
.nc-ref { display: inline-block; padding: 2px 10px; border-radius: 999px; background: #23324a; color: #fff; font-weight: 900; font-size: 16px; }
.nc-verse { margin: 0; padding: 8px 12px; border-left: 5px solid #f2a93b; border-radius: 6px 12px 12px 6px; background: #fff8e6;
  font-family: Georgia, 'Times New Roman', serif; font-size: 18px; line-height: 1.5; }
.nc-card.done .nc-verse { background: rgba(255, 255, 255, 0.7); border-left-color: #2a9d4b; }
.nc-blank { display: inline-block; min-width: 3.2em; margin: 0 2px; padding: 0 4px; border-bottom: 3px solid var(--ink);
  background: #ffe27a; border-radius: 4px 4px 0 0; text-align: center; font-family: var(--font); font-weight: 900; line-height: 1.2; }
.nc-clue { font-weight: 800; font-size: 20px; padding: 8px 12px; background: #fff8e6; border-radius: 12px; text-align: center; }
.nc-row { display: flex; gap: 8px; }
.nc-input { flex: 1; width: 0; min-width: 0; min-height: 52px; font-size: 18px; color: #111; padding: 8px 10px; }
.nc-check { flex: none; min-height: 52px; font-size: 18px; padding: 8px 14px; }
.nc-msg { padding: 6px 8px; border-radius: 12px; background: #ffe6e6; border: 2px solid var(--bad); font-size: 16px; font-weight: 800;
  text-align: center; overflow-wrap: anywhere; }
.nc-name { font-size: 22px; font-weight: 900; overflow-wrap: anywhere; }
.nc-by { font-size: 16px; opacity: 0.8; overflow-wrap: anywhere; }
.nc-win { background: #fff4b8; text-align: center; font-size: 22px; font-weight: 900; }
.nc-go { width: 100%; min-height: 64px; font-size: 20px; font-weight: 900; background: #7fe0a0; }
.nc-wait { text-align: center; gap: 4px; }
.nc-names { display: flex; flex-wrap: wrap; gap: 2px 12px; justify-content: center; }
.nc-timeup { text-align: center; font-size: 22px; font-weight: 900; }
.nc-pop { animation: nc-pop 0.6s ease-out; }
@keyframes nc-pop { 0% { transform: scale(0.85); } 60% { transform: scale(1.04); } 100% { transform: scale(1); } }
.nc-msg { animation: nc-shake 0.35s; }
@keyframes nc-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@media (prefers-reduced-motion: reduce) { .nc-pop, .nc-msg { animation: none; } }
`;
