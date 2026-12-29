// Small building blocks shared by the Toronto screens.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { TorontoContent } from '../content';
import type { Card } from '../logic/cards';
import type { Word } from '../logic/words';

export const GOT = '#2f9e5b';   // always shown with ✓ and the word GOT IT
export const PASS = '#f08a24';  // always shown with ↷ and the word PASS

export const css = `
.tr-root { position: absolute; inset: 0; display: flex; flex-direction: column; background: #10233f; color: #fff; overflow: hidden; }
.tr-root button { color: #111; }
/* Top bar and text pages stay about 560px wide (centred) on a big screen. */
.tr-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px max(10px, calc((100% - 560px) / 2)); font-weight: 900; font-size: 18px; }
.tr-page { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 10px;
  padding: 4px max(12px, calc((100% - 560px) / 2)) calc(12px + env(safe-area-inset-bottom)); }
.tr-top > span:first-child { min-width: 0; }
.tr-timer { flex: none; white-space: nowrap; font-size: 26px; font-weight: 900; padding: 0 10px; border-radius: 12px; font-variant-numeric: tabular-nums; }
.tr-warn { background: #ffd23f; color: #111; animation: tr-pulse 0.5s ease-in-out infinite alternate; }
@keyframes tr-pulse { from { transform: scale(1); } to { transform: scale(1.25); } }
.tr-word { flex: 1; min-height: 0; min-width: 0; overflow: hidden; display: flex; align-items: center; justify-content: center; padding: 8px; }
.tr-fit { display: inline-block; text-align: center; font-weight: 900; line-height: 1.05; overflow-wrap: normal; word-break: keep-all; hyphens: none; }
.tr-big { font-size: 34px; font-weight: 900; line-height: 1.1; }
.tr-card { background: rgba(255,255,255,0.1); border: 2px solid rgba(255,255,255,0.3); border-radius: 16px; padding: 10px 12px; }
.tr-flash { position: absolute; inset: 0; z-index: 30; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; animation: tr-fade var(--tr-flash) ease-out both; font-weight: 900; }
@keyframes tr-fade { 0% { opacity: 0.95; } 70% { opacity: 0.8; } 100% { opacity: 0; } }
.tr-count { position: absolute; inset: 0; z-index: 20; display: grid; place-items: center; background: rgba(16,35,63,0.9); font-size: 160px; font-weight: 900; }
.tr-count span { animation: pop 0.35s ease-out both; }
.tr-halves { position: absolute; inset: 0; z-index: 10; display: flex; }
.tr-half { flex: 1; border: none; border-radius: 0; box-shadow: none; min-height: 0; margin: 0; display: flex; align-items: flex-end; justify-content: center; padding: 10px; font-size: 22px; font-weight: 900; opacity: 0.92; }
.tr-half:active { transform: none; box-shadow: none; filter: brightness(1.2); }
.tr-recap { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 18px; }
`;

/** Is this box wider than tall? (Measures the round's own area, so it works in /dev frames too.) */
export function useLandscape(ref: React.RefObject<HTMLElement | null>) {
  const [landscape, setLandscape] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setLandscape(el.clientWidth > el.clientHeight);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return landscape;
}

/**
 * Text as big as fits its box, on at most `maxLines` lines, never breaking a
 * word in the middle. Readable from across the room.
 */
export function FitText({ text, maxPx = 260, minPx = 18, maxLines = 2 }: { text: string; maxPx?: number; minPx?: number; maxLines?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const b = box.current, el = inner.current;
      if (!b || !el) return;
      const w = b.clientWidth, h = b.clientHeight;
      let lo = minPx, hi = maxPx;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        el.style.fontSize = `${mid}px`;
        // inline-block: a word too long for the box makes the element wider than the box.
        const fits = el.offsetWidth <= w && el.offsetHeight <= h && el.offsetHeight <= mid * 1.05 * maxLines + 4;
        if (fits) lo = mid; else hi = mid;
      }
      el.style.fontSize = `${Math.floor(lo)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [text, maxPx, minPx, maxLines]);
  return (
    <div ref={box} style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <div ref={inner} className="tr-fit">{text}</div>
    </div>
  );
}

/** "⏱ 42", flashing and growing in the last seconds (not color alone). */
export function Timer({ leftMs, warnSeconds }: { leftMs: number; warnSeconds: number }) {
  const s = Math.max(0, Math.ceil(leftMs / 1000));
  const warn = s <= warnSeconds && leftMs > 0;
  return <span className={`tr-timer${warn ? ' tr-warn' : ''}`} aria-label={`${s} seconds left`}>⏱ {s}</span>;
}

export type FlashKind = 'g' | 'p' | 'undo' | 'time';
export interface FlashInfo { kind: FlashKind; at: number }

/** Full-screen green ✓ / orange ↷ after a mark. `soft` = see-through, for phones people read from. */
export function Flash({ c, flash, soft }: { c: TorontoContent; flash: FlashInfo | null; soft?: boolean }) {
  const [shown, setShown] = useState<FlashInfo | null>(null);
  useEffect(() => {
    if (!flash) return;
    setShown(flash);
    const t = setTimeout(() => setShown(null), c.flashMs + 50);
    return () => clearTimeout(t);
  }, [flash, c.flashMs]);
  if (!shown) return null;
  const look = {
    g: { bg: GOT, sym: c.text.gotSymbol, label: c.text.gotIt },
    p: { bg: PASS, sym: c.text.passSymbol, label: c.text.pass },
    undo: { bg: '#5c6b80', sym: '↶', label: c.text.undo.replace('↶', '').trim() },
    time: { bg: '#c0392b', sym: c.text.timeUpSymbol, label: c.text.timeUp },
  }[shown.kind];
  return (
    <div key={shown.at} className="tr-flash" style={{ background: soft ? 'transparent' : look.bg, ['--tr-flash' as string]: `${c.flashMs}ms`, boxShadow: soft ? `inset 0 0 0 14px ${look.bg}` : undefined }}>
      {!soft && <><div style={{ fontSize: 140, lineHeight: 1 }} aria-hidden>{look.sym}</div><div style={{ fontSize: 40 }}>{look.label}</div></>}
    </div>
  );
}

/** The words of one turn: ✓ got, ↷ passed, ⏱ time ran out. */
export function Recap({ c, cards, words, title }: { c: TorontoContent; cards: readonly Card[]; words: readonly Word[]; title: ReactNode }) {
  const got = cards.filter((x) => x.mark === 'g').length;
  return (
    <div className="tr-card" style={{ display: 'grid', gap: 6 }}>
      <div style={{ fontWeight: 900 }}>{title}: {got} {c.text.pts}</div>
      <div className="tr-recap">
        {cards.map((x, i) => {
          const w = words[x.word];
          const sym = x.mark === 'g' ? c.text.gotSymbol : x.mark === 'p' ? c.text.passSymbol : c.text.timeUpSymbol;
          const label = x.mark === 'g' ? c.text.got : x.mark === 'p' ? c.text.passed : c.text.unmarked;
          return (
            <span key={i} title={label} style={{ opacity: x.mark === 'g' ? 1 : 0.75, fontWeight: x.mark === 'g' ? 800 : 500 }}>
              <span aria-label={label} style={{ color: x.mark === 'g' ? '#7ee2a8' : x.mark === 'p' ? '#ffc078' : '#ddd' }}>{sym}</span> {w?.text}
              {w?.ref ? <span style={{ opacity: 0.7, fontSize: 16 }}> ({w.ref})</span> : null}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** GOT IT / PASS button for the judge (and the grace second). */
export function MarkButton({ kind, c, onPress, style }: { kind: 'g' | 'p'; c: TorontoContent; onPress: () => void; style?: React.CSSProperties }) {
  return (
    <button
      onClick={onPress}
      style={{ background: kind === 'g' ? GOT : PASS, color: '#fff', fontSize: 28, fontWeight: 900, minHeight: 90, flex: 1, whiteSpace: 'nowrap', padding: '8px 6px', ...style }}
    >
      <span aria-hidden>{kind === 'g' ? c.text.gotSymbol : c.text.passSymbol}</span> {kind === 'g' ? c.text.gotIt : c.text.pass}
    </button>
  );
}

/** NOT IN PERSON MODE on / off, for the whole team. `small` = just the button, during a turn. */
export function RemoteSwitch({ c, on, onChange, small }: { c: TorontoContent; on: boolean; onChange: (on: boolean) => void; small?: boolean }) {
  const t = c.text;
  if (small) return <button className="secondary" onClick={() => onChange(true)} style={{ fontSize: 16, minHeight: 48 }}>{t.remoteButton}</button>;
  return (
    <div className="tr-card" style={{ display: 'grid', gap: 6, textAlign: 'center' }}>
      {on ? (
        <>
          <strong style={{ fontSize: 20 }}>✓ {t.remoteOn}</strong>
          <span style={{ fontSize: 16 }}>{t.remoteOnHelp}</span>
          <button className="secondary" onClick={() => onChange(false)} style={{ fontSize: 16, minHeight: 48, justifySelf: 'center' }}>{t.remoteOff}</button>
        </>
      ) : (
        <>
          <button onClick={() => onChange(true)} style={{ fontSize: 20, minHeight: 56 }}>{t.remoteButton}</button>
          <span style={{ fontSize: 16 }}>{t.remoteHelp}</span>
        </>
      )}
    </div>
  );
}
