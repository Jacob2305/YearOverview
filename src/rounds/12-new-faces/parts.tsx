// Small pieces of the New Faces screens: styles, the hint picture and the team list.
import { useState, type FocusEvent } from 'react';
import type { NewFacesContent } from './content';
import type { FrameResult } from './logic/bowling';
import type { PlayerRow } from './logic/progress';

// The look (cards, answer box, buttons, celebration) matches the other side
// stops (Babies, Newcomers, Secret Angel): same sizes and colours.
export const css = `
.nf-root { position: absolute; inset: 0; display: flex; flex-direction: column; font-size: 18px; line-height: 1.35; color: var(--ink);
  background: linear-gradient(180deg, #fff1d6 0%, #ffd9a8 100%);
  padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
.nf-col { flex: 1; min-height: 0; width: 100%; max-width: 480px; margin: 0 auto; display: flex; flex-direction: column; }
.nf-root button { min-height: 52px; font-size: 18px; }
.nf-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px 4px; font-weight: 900; font-size: 18px; }
.nf-tag { padding: 4px 14px; border-radius: 999px; background: #ffc48a; border: 2px solid var(--ink); font-size: 16px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.nf-card { background: var(--card, #fff); border: 3px solid var(--ink); border-radius: 18px; padding: 12px; box-shadow: 0 4px 0 var(--ink); }
.nf-q { font-size: 22px; font-weight: 900; line-height: 1.25; text-align: center; }
.nf-input { flex: 1; width: 0; min-width: 0; min-height: 52px; font-size: 18px; padding: 8px 10px; color: #111; }
.nf-msg { padding: 6px 8px; border-radius: 12px; background: #ffe6e6; border: 2px solid var(--bad); font-size: 16px; font-weight: 800;
  text-align: center; animation: nf-shake 0.35s; }
.nf-win { background: #fff4b8; text-align: center; }
.nf-go { background: #7fe0a0 !important; }
.nf-scroll { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; padding: 8px 12px 20px;
  display: flex; flex-direction: column; gap: 12px; }
.nf-center { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 14px; padding: 16px 12px; }
.nf-big { width: 100%; font-size: 20px !important; font-weight: 900; min-height: 64px !important; }
.nf-bar { display: flex; justify-content: space-between; gap: 6px; padding: 2px 12px 6px; font-weight: 800; flex-wrap: wrap; }
.nf-tip { position: absolute; left: 10px; right: 10px; bottom: 124px; text-align: center; font-weight: 800; color: #fff;
  background: rgba(43, 33, 24, 0.75); border-radius: 12px; padding: 6px 8px; pointer-events: none; }
.nf-result { position: absolute; left: 12px; right: 12px; bottom: 90px; display: flex; flex-direction: column; gap: 10px; }
.nf-modal { position: absolute; inset: 0; z-index: 5; background: rgba(43, 33, 24, 0.6); display: flex; align-items: center; justify-content: center;
  padding: 12px max(12px, env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left)); }
@keyframes nf-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@media (prefers-reduced-motion: reduce) { .nf-msg { animation: none; } }
`;

/** On a phone the keyboard covers the bottom half: scroll the focused text box to the middle once it is up. */
export function keepAboveKeyboard(e: FocusEvent<HTMLElement>) {
  const el = e.currentTarget;
  setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
}

/** Replace {n} in a text. */
export const fill = (s: string, n: number) => s.replace('{n}', String(n));

/** "🎳 Strike!", "✨ Spare" or "7 pins". */
export function frameText(c: NewFacesContent, f: FrameResult): string {
  if (f.kind === 'strike') return c.text.awardStrike;
  if (f.kind === 'spare') return c.text.awardSpare;
  return `${f.pins} pins`;
}

/** The hint: the picture full width, or a placeholder if it is missing. */
export function HintModal({ c, onClose }: { c: NewFacesContent; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="nf-modal" role="dialog" aria-label={c.text.hintTitle} onClick={onClose}>
      <div className="nf-card pop" style={{ width: '100%', maxWidth: 420, maxHeight: '100%', display: 'flex', flexDirection: 'column', gap: 8 }} onClick={(e) => e.stopPropagation()}>
        <strong style={{ fontSize: 20 }}>{c.text.hint}</strong>
        {failed ? (
          <div style={{ aspectRatio: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff7ec', border: '2px dashed var(--ink)', borderRadius: 12, fontSize: 20, fontWeight: 800 }}>
            {c.text.hintMissing}
          </div>
        ) : (
          <img src={c.photo} alt={c.text.hintTitle} onError={() => setFailed(true)} draggable={false}
            style={{ width: '100%', minHeight: 0, flex: '0 1 auto', objectFit: 'contain', borderRadius: 12, border: '2px solid var(--ink)', display: 'block', background: '#2b2118' }} />
        )}
        <button onClick={onClose}>{c.text.close}</button>
      </div>
    </div>
  );
}

/** The team: each player's stage and points (status in words, not colour only). */
export function TeamList({ c, rows, meId }: { c: NewFacesContent; rows: PlayerRow[]; meId: string }) {
  const status = (r: PlayerRow) => (r.stage === 'done' ? c.text.statusDone : r.stage === 'bowling' ? c.text.statusBowling : c.text.statusQuestion);
  return (
    <div className="nf-card" style={{ display: 'grid', gap: 4, textAlign: 'left' }}>
      <strong>{c.text.team}</strong>
      {rows.map((r) => (
        <div key={r.id} style={{ display: 'flex', gap: 8, alignItems: 'center', opacity: r.connected || r.record ? 1 : 0.5 }}>
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: r.id === meId ? 900 : 600 }}>
            {r.connected ? '' : '📴 '}{r.name}
          </span>
          <span>{status(r)}</span>
          <span style={{ minWidth: 56, textAlign: 'right', fontWeight: 800 }}>{r.points} {c.text.pts}</span>
        </div>
      ))}
    </div>
  );
}
