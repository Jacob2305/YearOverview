// Small shared pieces: styles, the six boxes, the "sound: ON FULL BLAST"
// speaker, the pretend laptop's window frame, menus and dialogs, and the Ui
// bundle every screen gets.
import type { CSSProperties, ReactNode } from 'react';
import { REQ_IDS, type AvContent, type ReqId } from '../content';
import type { Move, PC } from '../logic/types';
import { IClose, IMax, IMin } from './icons';

/** What is open on THIS phone only (menus, dialogs, folders). */
export type Sheet =
  | null
  | { k: 'folder'; path: string[]; back: string[][] } // File Explorer at path ([] = This PC); back = where Back goes
  | { k: 'start' }             // the start menu
  | { k: 'person'; id: string } // one participant's menu (Mute / Stop Video)
  | { k: 'hostTools' }
  | { k: 'pMenu' }             // the "More" menu at the bottom of the Participants panel
  | { k: 'leave' }
  | { k: 'audio' }             // the little arrow next to Mute
  | { k: 'video' }             // the little arrow next to Stop Video
  | { k: 'more' }
  | { k: 'settings'; tab: number };

/** A box the player can type in (the big typing box above the laptop). */
export type Field = 'url' | 'email' | 'pass';
/**
 * What this phone typed. Private to this phone: never synced, saved or sent.
 * `failed` = the address that showed "This site can't be reached" ('' = none).
 */
export interface Typed { url: string; failed: string; email: string; pass: string; signInError: boolean }
export const NO_TYPING: Typed = { url: '', failed: '', email: '', pass: '', signInError: false };

/** A non-text file open in its own window: where it is, and when it was opened (play time). */
export interface OpenedFile { path: string[]; at: number }

/** Everything a screen needs. */
export interface Ui {
  c: AvContent;
  pc: PC;
  now: number;           // play time
  act: (m: Move) => void;
  glow: (id: string) => boolean;
  sheet: Sheet;
  open: (s: Sheet) => void;
  panel: boolean;        // the meeting's Participants panel is open (this phone only)
  setPanel: (on: boolean) => void;
  toast: (text: string) => void;
  clock: string;         // the taskbar clock, e.g. "9:47 AM"
  // ---- more private windows (this phone only)
  note: string[] | null;  // the file open in Notepad (a path in content.fs)
  setNote: (path: string[] | null) => void;
  opened: OpenedFile | null; // a non-text file open in its window (Photos, Setup, …)
  setOpened: (f: OpenedFile | null) => void;
  zoomApp: boolean;       // the Zoom app's sign-in window is open
  setZoomApp: (on: boolean) => void;
  typed: Typed;
  setTyped: (patch: Partial<Typed>) => void;
  editing: Field | null;  // the big typing box is open for this field
  edit: (f: Field | null) => void;
}

/** Class name for something that may glow (hint level 2). */
export const g = (ui: Ui, id: string, base = '') => `${base}${ui.glow(id) ? ' av-glow' : ''}`;

// ---------------------------------------------------------------------------
// Styles. Phone parts (top bar, boxes, viewer bar) are big; everything inside
// the pretend laptop (.av-screen) is desktop-sized on purpose.
export const css = `
.av-root { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; background: #2b2540; color: #fff; font-size: 16px; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.av-root button { font-size: 16px; }
.av-top { display: flex; align-items: center; gap: 6px; padding: 4px 6px 2px; font-weight: 900; font-size: 18px; flex: none; }
.av-top button { padding: 0; box-shadow: 0 3px 0 var(--ink); }
.av-boxes { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; padding: 2px 6px; flex: none; }
.av-box { border: 2px solid #fff; border-radius: 10px; min-height: 44px; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.05; font-weight: 900; background: rgba(255,255,255,0.08); text-align: center; }
.av-box.ok { background: #2fbf71; border-color: #c8ffe0; color: #04210f; }
.av-box.ok.pop { animation: pop 0.35s ease-out both; }
/* an empty tick box, drawn (the ⬜ emoji looks different on every phone) */
.av-chk { display: inline-block; width: 16px; height: 16px; border: 2px solid currentColor; border-radius: 4px; vertical-align: middle; opacity: 0.85; }
.av-box-label { display: none; }
/* wide screens (laptop): icon, name and tick in one line */
@media (min-width: 700px) {
  .av-box { flex-direction: row; gap: 6px; padding: 0 6px; }
  .av-box-label { display: inline; font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
}
.av-hint { min-height: 22px; padding: 0 8px; font-size: 16px; line-height: 1.2; color: #ffe9a8; flex: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.av-toast { position: absolute; left: 8px; right: 8px; top: 56px; z-index: 40; background: #202020; color: #fff; border: 1px solid #555; padding: 10px 12px; border-radius: 10px; text-align: center; font-weight: 700; font-size: 16px; pointer-events: none; animation: pop 0.25s ease-out; box-shadow: 0 6px 20px rgba(0,0,0,0.5); }

/* ---- the remote-desktop viewer around the laptop screen */
.av-viewer { flex: 1; min-height: 0; margin: 2px 4px 4px; display: flex; flex-direction: column; background: #16171a; border: 1px solid #000; border-radius: 10px; overflow: hidden; position: relative; box-shadow: 0 4px 14px rgba(0,0,0,0.4); }
.av-vbar { flex: none; height: 48px; display: flex; align-items: center; gap: 2px; padding-left: 10px; background: linear-gradient(#3b3e44, #2a2c30); border-bottom: 1px solid #000; color: #e8eaed; font-size: 16px; }
.av-vbar .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; }
.av-vbar .name small { font-weight: 400; color: #aab; font-size: 16px; }
.av-vbar .dot { width: 10px; height: 10px; border-radius: 50%; background: #3ddc84; box-shadow: 0 0 6px #3ddc84; flex: none; margin-right: 6px; }
.av-vbar button { min-width: 48px; min-height: 48px; height: 48px; padding: 0 4px; border: 0; border-left: 1px solid #1c1d20; border-radius: 0; background: transparent; color: #e8eaed; box-shadow: none; font-size: 22px; font-weight: 700; }
.av-vbar button.zl { font-size: 16px; min-width: 58px; }
.av-vbar button:active { transform: none; background: rgba(255,255,255,0.12); }
.av-pan { flex: 1; min-height: 0; overflow: auto; display: flex; touch-action: pan-x pan-y; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; background: #0c0c0e; }
.av-sizer { flex: none; margin: auto; position: relative; }
.av-screen { position: absolute; left: 0; top: 0; transform-origin: 0 0; overflow: hidden; background: #000; color: #1b1b1b; font: 14px/1.35 'Segoe UI', system-ui, -apple-system, Roboto, Arial, sans-serif; font-weight: 400; cursor: default; }

/* reset the game's big chunky buttons inside the laptop (:where = weakest, so classes below win) */
:where(.av-screen) button { font: inherit; font-weight: inherit; min-height: 0; min-width: 0; padding: 0; margin: 0; border: 0; border-radius: 0; background: none; color: inherit; box-shadow: none; cursor: default; display: inline-flex; align-items: center; gap: 6px; text-align: left; line-height: 1.2; }
:where(.av-screen) button:active { transform: none; box-shadow: none; }
:where(.av-screen) button:disabled { opacity: 0.45; }
:where(.av-screen) input { font: inherit; min-height: 0; padding: 0 10px; border: 1px solid #c8c8c8; border-radius: 4px; background: #fff; color: #1b1b1b; height: 32px; }

/* ---- windows */
.w-win { position: absolute; display: flex; flex-direction: column; background: #fff; border: 1px solid rgba(0,0,0,0.3); border-radius: 8px; overflow: hidden; box-shadow: 0 12px 40px rgba(0,0,0,0.38), 0 0 0 1px rgba(255,255,255,0.08); z-index: 5; }
.w-win.max { left: 0; top: 0; right: 0; bottom: 48px; border: 0; border-radius: 0; }
.w-title { flex: none; height: 32px; display: flex; align-items: center; gap: 8px; padding-left: 12px; font-size: 12px; background: #f3f3f3; color: #1b1b1b; }
.w-title.dark { background: #1f1f23; color: #e6e6e6; }
.w-title .grow { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.w-ctl { width: 46px; height: 32px; justify-content: center; flex: none; }
.w-ctl:hover { background: rgba(128,128,128,0.18); }
.w-ctl.x:hover, .w-ctl.x:active { background: #c42b1c !important; color: #fff; }
.w-btn { white-space: nowrap; height: 32px; padding: 0 18px !important; border: 1px solid #c9c9c9 !important; border-radius: 4px !important; background: #fdfdfd !important; justify-content: center; font-size: 14px; }
.w-btn.primary { background: #0e6cd1 !important; border-color: #0b5cb3 !important; color: #fff; }
.w-btn.red { background: #e5484d !important; border-color: #c93b40 !important; color: #fff; }

/* ---- menus (light = laptop, dark = meeting app) */
.w-menu { position: absolute; z-index: 30; min-width: 280px; padding: 4px; background: #f9f9f9; color: #1b1b1b; border: 1px solid #d3d3d3; border-radius: 8px; box-shadow: 0 10px 30px rgba(0,0,0,0.28); }
.w-menu.dark { background: #2b2b31; color: #f1f1f1; border-color: #45454d; }
.w-mi { width: 100%; height: 36px; padding: 0 12px !important; border-radius: 4px !important; font-size: 14px; gap: 10px !important; }
.w-mi:hover { background: rgba(128,128,128,0.16) !important; }
.w-mi .chk { width: 16px; flex: none; display: inline-flex; }
.w-mh { padding: 8px 12px 4px; font-size: 12px; color: #8a8a93; font-weight: 600; }
.w-sep { height: 1px; margin: 4px 6px; background: rgba(128,128,128,0.3); }
.w-dim { position: absolute; inset: 0; z-index: 35; background: rgba(0,0,0,0.38); display: grid; place-items: center; }
.w-dlg { background: #fff; color: #1b1b1b; border-radius: 10px; box-shadow: 0 16px 50px rgba(0,0,0,0.45); overflow: hidden; display: flex; flex-direction: column; }

/* ---- hints, sound bars, teammates' cursors */
.av-glow { animation: av-glow 1.1s ease-in-out infinite; position: relative; z-index: 3; }
.av-cursor { position: absolute; z-index: 60; pointer-events: none; animation: av-fade 1.6s ease-in forwards; }
.av-cursor .tag { margin: -4px 0 0 14px; padding: 2px 8px; border-radius: 4px; color: #fff; font-size: 13px; font-weight: 700; white-space: nowrap; box-shadow: 0 1px 3px rgba(0,0,0,0.4); }
.av-cursor::before { content: ''; position: absolute; left: -14px; top: -14px; width: 28px; height: 28px; border-radius: 50%; border: 3px solid var(--cc); animation: av-ring 0.8s ease-out forwards; }
.av-wobble { display: inline-block; animation: av-wobble 0.35s ease-in-out infinite alternate; }
.av-bars { display: inline-flex; align-items: flex-end; gap: 2px; height: 16px; vertical-align: middle; }
.av-bars i { display: block; width: 3px; background: currentColor; border-radius: 2px; animation: av-bar 0.5s ease-in-out infinite alternate; }
.av-spin { animation: av-spin 1.2s linear infinite; }
.av-dance { animation: av-dance 0.5s ease-in-out infinite alternate; }
.av-note { animation: av-note 1s ease-in-out infinite alternate; fill: #fff; }
.av-shake { animation: av-shake 0.25s linear infinite; }
@keyframes av-glow { 0%,100% { box-shadow: 0 0 0 3px #ffd76a, 0 0 12px 2px rgba(255,215,106,0.7); } 50% { box-shadow: 0 0 0 6px #ffd76a, 0 0 24px 6px rgba(255,215,106,0.9); } }
@keyframes av-ring { from { transform: scale(0.3); opacity: 1; } to { transform: scale(1.6); opacity: 0; } }
@keyframes av-fade { 0%, 70% { opacity: 1; } 100% { opacity: 0; } }
@keyframes av-wobble { from { transform: rotate(-12deg) scale(1); } to { transform: rotate(12deg) scale(1.15); } }
@keyframes av-bar { from { height: 20%; } to { height: 100%; } }
@keyframes av-spin { to { transform: rotate(360deg); } }
@keyframes av-dance { from { transform: rotate(-10deg) translateY(0); } to { transform: rotate(10deg) translateY(-6px); } }
@keyframes av-note { from { transform: translateY(0); opacity: 0.5; } to { transform: translateY(-6px); opacity: 1; } }
@keyframes av-shake { 0% { transform: translate(0,0); } 25% { transform: translate(1px,-1px); } 50% { transform: translate(-1px,1px); } 75% { transform: translate(1px,1px); } }
@keyframes av-big { 0% { transform: scale(0.4) rotate(-8deg); } 60% { transform: scale(1.15) rotate(3deg); } 100% { transform: scale(1) rotate(0); } }
@keyframes av-up { from { transform: translateY(10px); opacity: 0; } to { transform: none; opacity: 1; } }
`;

/** A few bouncing bars: "this is making sound". */
export function Bars({ n = 4, color }: { n?: number; color?: string }) {
  return (
    <span className="av-bars" style={{ color }} aria-hidden>
      {Array.from({ length: n }, (_, i) => <i key={i} style={{ animationDelay: `${(i * 0.13) % 0.5}s` }} />)}
    </span>
  );
}

/** The wobbling speaker: shows sound even on a silent phone. */
export function Blast({ text }: { text: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 900 }}>
      <span className="av-wobble" style={{ fontSize: 26 }} aria-hidden>🔊</span>
      <span>{text}</span>
      <Bars n={5} />
    </span>
  );
}

/** The row of six boxes. Unknown ones say ???. */
export function Boxes({ c, done, revealed }: { c: AvContent; done: Record<ReqId, boolean>; revealed: Record<ReqId, number> }) {
  return (
    <div className="av-boxes" role="list" aria-label="Checklist">
      {REQ_IDS.map((id) => {
        const r = c.reqs[id];
        const known = done[id] || revealed[id] >= 0;
        return (
          <div key={id + String(done[id])} role="listitem" className={`av-box${done[id] ? ' ok pop' : ''}`} aria-label={known ? `${r.label}: ${done[id] ? 'done' : 'not yet'}` : 'unknown'}>
            {known ? <span style={{ fontSize: 18 }} aria-hidden>{r.icon}</span> : null}
            {known && <span className="av-box-label" aria-hidden>{r.label}</span>}
            <span style={{ fontSize: known ? 16 : 18 }}>{done[id] ? '✅' : known ? <span className="av-chk" /> : '???'}</span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * A laptop window: title bar (icon, title, minimise / maximise / close) and
 * its content. `max` = fills the screen above the taskbar. `tabs` replaces
 * the title (the browser puts its tabs in the title bar).
 */
export function WinWindow({ title, icon, max, style, dark, onMin, onClose, onMax, closeLabel = 'Close', closeGlow, children, titleBar, sheet, className }: {
  title?: string; icon?: ReactNode; max?: boolean; style?: CSSProperties; dark?: boolean; className?: string;
  onMin?: () => void; onMax?: () => void; onClose?: () => void; closeLabel?: string; closeGlow?: boolean;
  titleBar?: ReactNode; sheet?: boolean; children: ReactNode;
}) {
  return (
    <div className={`w-win${max ? ' max' : ''}${className ? ` ${className}` : ''}`} style={style} data-sheet={sheet ? '' : undefined}>
      <div className={`w-title${dark ? ' dark' : ''}`} style={titleBar ? { paddingLeft: 0, height: 40, alignItems: 'flex-end' } : undefined}>
        {titleBar ?? (<>{icon}<span className="grow">{title}</span></>)}
        <div style={{ display: 'flex', alignSelf: 'flex-start', marginLeft: 'auto' }}>
          <button className="w-ctl" onClick={onMin ?? onClose} aria-label="Minimize"><IMin size={16} /></button>
          <button className="w-ctl" onClick={onMax} aria-label="Maximize"><IMax size={14} /></button>
          <button className={`w-ctl x${closeGlow ? ' av-glow' : ''}`} onClick={onClose} aria-label={closeLabel}><IClose size={16} /></button>
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>{children}</div>
    </div>
  );
}

/** A pop-up menu at a fixed place. Tapping outside closes it. */
export function Menu({ ui, style, dark, children }: { ui: Ui; style: CSSProperties; dark?: boolean; children: ReactNode }) {
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, zIndex: 29 }} onClick={() => ui.open(null)} />
      <div className={`w-menu${dark ? ' dark' : ''}`} style={{ animation: 'av-up 0.12s ease-out', ...style }} role="menu" data-sheet="">
        {children}
      </div>
    </>
  );
}

/** One menu row. `checked` shows a tick (for on/off settings). */
export function MenuItem({ label, onClick, checked, icon, glow, right }: { label: ReactNode; onClick: () => void; checked?: boolean; icon?: ReactNode; glow?: boolean; right?: ReactNode }) {
  return (
    <button className={`w-mi${glow ? ' av-glow' : ''}`} role={checked === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={checked} onClick={onClick}>
      {checked !== undefined && <span className="chk">{checked ? '✓' : ''}</span>}
      {icon}
      <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
      {right}
    </button>
  );
}

/** A dialog in the middle of the screen (or of a window), with a dark backdrop. */
export function Dialog({ ui, width, children }: { ui: Ui; width: number; children: ReactNode }) {
  return (
    <div className="w-dim" onClick={(e) => { if (e.target === e.currentTarget) ui.open(null); }}>
      <div className="w-dlg" style={{ width, animation: 'av-up 0.15s ease-out' }} role="dialog" data-sheet="">{children}</div>
    </div>
  );
}
