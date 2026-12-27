// The React parts around the garden canvas: top bar, tool row, waiting card
// and the end card. Nothing here changes more than a few times a second.
import type { CSSProperties, PointerEvent } from 'react';
import type { VolunteerDayContent } from './content';
import type { Phase, Tool } from './logic/types';
import { TOOLS } from './logic/types';
import { IconCanvas } from './render/IconCanvas';
import { TOOL_ICON, type IconName } from './render/icons';

const INK = '#3b2a20';
const MAX_W = 560; // widest the top bar and tool row get (laptops)

export const vdCss = `
@keyframes vd-rush { 0%,100% { background:#ff5a4f; transform:scale(1) } 50% { background:#ffd23f; transform:scale(1.06) } }
@keyframes vd-hint { 0%,100% { transform: translate(-50%, 0) } 50% { transform: translate(-50%, -6px) } }
@keyframes vd-pop { 0% { transform: scale(0.7); opacity: 0 } 100% { transform: scale(1); opacity: 1 } }
.vd-tool { -webkit-tap-highlight-color: transparent; touch-action: none; }
`;

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** `timeLeftMs` null = no clock (the practice and the wait before the garden opens). */
export function TopBar({ c, timeLeftMs, phase, points }: { c: VolunteerDayContent; timeLeftMs: number | null; phase: Phase | null; points: number }) {
  const label = phase === 'rush' ? `🔥 ${c.text.rush}` : phase === 'normal' ? `🌻 ${c.text.busy}` : `🌤️ ${c.text.calm}`;
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '4px 8px', height: 44, flexShrink: 0, width: '100%', maxWidth: MAX_W, margin: '0 auto' }}>
      {timeLeftMs != null ? <span style={chip}>⏱ {fmt(timeLeftMs)}</span> : <span />}
      {phase && (
        <span style={{ ...chip, ...(phase === 'rush' ? { animation: 'vd-rush 0.8s ease-in-out infinite', color: INK } : {}) }}>{label}</span>
      )}
      <span style={chip}>⭐ {points} {c.text.pts}</span>
    </div>
  );
}

// Each tool button has its own background shape, so the tools differ by
// shape and icon, not just colour.
const SHAPES: Record<Tool, CSSProperties> = {
  seed: { borderRadius: '50%' },
  water: { borderRadius: '50% 50% 50% 8%', transform: 'rotate(-45deg)' },
  swat: { borderRadius: 6, transform: 'rotate(45deg) scale(0.86)' },
  spray: { clipPath: 'polygon(25% 3%, 75% 3%, 100% 50%, 75% 97%, 25% 97%, 0 50%)', borderRadius: 0 },
  glove: { clipPath: 'polygon(50% 0, 100% 22%, 88% 100%, 12% 100%, 0 22%)', borderRadius: 0 },
};
const SHAPE_COLORS: Record<Tool, string> = { seed: '#f6e2c0', water: '#cfeaff', swat: '#ffd8cc', spray: '#eadcff', glove: '#fff0bf' };

/** `hint` = a bouncing arrow over that tool (the practice). */
export function ToolBar({ c, tool, onTool, locked, hint }: { c: VolunteerDayContent; tool: Tool; onTool: (t: Tool) => void; locked: boolean; hint?: Tool | null }) {
  const press = (t: Tool) => (e: PointerEvent) => { e.preventDefault(); onTool(t); };
  return (
    <div style={{ position: 'relative', zIndex: 6, padding: '4px 6px', paddingBottom: 'max(6px, env(safe-area-inset-bottom))', flexShrink: 0, background: '#e9d3a8', borderTop: `3px solid ${INK}` }}>
      {/* Capped width, so the buttons do not stretch on a laptop */}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${TOOLS.length}, 1fr)`, gap: 4, maxWidth: MAX_W, margin: '0 auto' }}>
      {TOOLS.map((t) => {
        const on = t === tool;
        return (
          <button key={t} className="vd-tool" onPointerDown={press(t)} aria-pressed={on} aria-label={c.text.tools[t]}
            style={{
              position: 'relative', minWidth: 0, height: 74, padding: '2px 0 0', margin: 0, borderRadius: 14,
              border: `${on ? 4 : 2}px solid ${INK}`, background: on ? '#ffd23f' : '#fffaf0',
              boxShadow: on ? `0 0 0 2px #fff, 0 2px 0 ${INK}` : `0 3px 0 ${INK}`, transform: on ? 'translateY(-4px)' : 'none',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', gap: 1, color: INK,
            }}>
            <span style={{ position: 'relative', width: 42, height: 42, display: 'grid', placeItems: 'center' }}>
              <span style={{ position: 'absolute', inset: 2, background: SHAPE_COLORS[t], border: SHAPES[t].clipPath ? undefined : `2px solid ${INK}`, ...SHAPES[t] }} />
              <span style={{ position: 'relative' }}><IconCanvas name={TOOL_ICON[t] as IconName} size={36} /></span>
            </span>
            <span style={{ fontSize: 16, fontWeight: 900, lineHeight: 1.1, textDecoration: on ? 'underline' : 'none', textUnderlineOffset: 3 }}>{c.text.tools[t]}</span>
            {hint === t && !on && (
              <span aria-hidden style={{ position: 'absolute', left: '50%', top: -30, fontSize: 26, pointerEvents: 'none', animation: 'vd-hint 0.8s ease-in-out infinite' }}>⬇️</span>
            )}
          </button>
        );
      })}
      </div>
      {locked && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(59,42,32,0.45)', display: 'grid', placeItems: 'center', fontSize: 30, pointerEvents: 'none' }} aria-hidden>
          ✖⏳
        </div>
      )}
    </div>
  );
}

/** Before the garden opens: "Waiting for your team… (2 of 4 ready)", then "Garden opens in 3". */
export function Waiting({ c, ready, total, secondsLeft }: { c: VolunteerDayContent; ready: number; total: number; secondsLeft: number | null }) {
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 5, display: 'grid', placeItems: 'center', background: 'rgba(255,250,236,0.9)', padding: 12 }}>
      <div role="status" style={{ background: '#fffaf0', border: `3px solid ${INK}`, borderRadius: 18, padding: '14px 18px', textAlign: 'center', maxWidth: 340, animation: 'vd-pop 0.25s ease-out' }}>
        {secondsLeft != null ? (
          <div style={{ fontSize: 26, fontWeight: 900 }}>{c.text.opensIn} {Math.max(1, secondsLeft)}</div>
        ) : (
          <>
            <div style={{ fontSize: 20, fontWeight: 900 }}>{c.text.youAreReady}</div>
            <div style={{ fontSize: 20, fontWeight: 800, marginTop: 6 }}>{c.text.waitTeam}</div>
            <div style={{ fontSize: 18, marginTop: 4 }}>({ready} {c.text.readyOf} {total} {c.text.readyWord})</div>
          </>
        )}
      </div>
    </div>
  );
}

export function EndCard({ c, title, points, finished, lost, awards }: { c: VolunteerDayContent; title: string; points: number; finished: number; lost: number; awards: string[] }) {
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 6, display: 'grid', placeItems: 'center', background: 'rgba(59,42,32,0.45)', padding: 12 }}>
      <div style={{ background: '#fffaf0', border: `3px solid ${INK}`, borderRadius: 18, padding: '12px 16px', textAlign: 'center', animation: 'vd-pop 0.25s ease-out', maxWidth: 340 }}>
        <div style={{ fontSize: 26, fontWeight: 900 }}>{title}</div>
        <div style={{ fontSize: 22, fontWeight: 900, margin: '4px 0' }}>⭐ {points} {c.text.pts}</div>
        <div style={{ fontSize: 18 }}>🌳 {finished} {c.text.trees} · 🪵 {lost} {c.text.lost}</div>
        {awards.length > 0 && (
          <div style={{ marginTop: 8, fontSize: 16, textAlign: 'left', lineHeight: 1.3 }}>
            {awards.map((a) => <div key={a}>{a}</div>)}
          </div>
        )}
      </div>
    </div>
  );
}

const chip: CSSProperties = {
  background: '#fffaf0', border: `3px solid ${INK}`, borderRadius: 999, padding: '2px 10px', fontSize: 17, fontWeight: 900,
  boxShadow: `0 2px 0 ${INK}`, whiteSpace: 'nowrap', color: INK,
};
