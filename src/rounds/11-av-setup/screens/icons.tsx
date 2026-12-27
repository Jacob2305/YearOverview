// Small line icons for the pretend laptop (original drawings, inline SVG).
// No logo files: the Zoom-style and Chrome-style icons are our own drawings
// in the style of those apps (the owner asked for recognizable apps).
import type { ReactNode } from 'react';
import type { FaviconKind } from '../content';

export type { FaviconKind };

type P = { size?: number; color?: string };

/** A 24×24 line icon. */
function Line({ size = 20, color = 'currentColor', children }: P & { children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flex: 'none', display: 'block' }}>
      {children}
    </svg>
  );
}

// ---- window and browser controls
export const IMin = (p: P) => <Line {...p}><path d="M6 12h12" /></Line>;
export const IMax = (p: P) => <Line {...p}><rect x="6" y="6" width="12" height="12" rx="1.5" /></Line>;
export const IRestore = (p: P) => <Line {...p}><rect x="5" y="8" width="11" height="11" rx="1.5" /><path d="M8 5h9.5A1.5 1.5 0 0 1 19 6.5V16" /></Line>;
export const IClose = (p: P) => <Line {...p}><path d="M6 6l12 12M18 6L6 18" /></Line>;
export const IBack = (p: P) => <Line {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></Line>;
export const IForward = (p: P) => <Line {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Line>;
export const IRefresh = (p: P) => <Line {...p}><path d="M19 12a7 7 0 1 1-2.1-5M19 4v4h-4" /></Line>;
export const IHome = (p: P) => <Line {...p}><path d="M4 11l8-7 8 7M6 9.5V20h12V9.5" /></Line>;
export const ILock = (p: P) => <Line {...p}><rect x="6" y="11" width="12" height="9" rx="2" /><path d="M9 11V8a3 3 0 0 1 6 0v3" /></Line>;
export const IStar = (p: P) => <Line {...p}><path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" /></Line>;
export const IPlus = (p: P) => <Line {...p}><path d="M12 5v14M5 12h14" /></Line>;
export const IDots = (p: P) => <Line {...p}><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></Line>;
export const IDotsV = (p: P) => <Line {...p}><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></Line>;
export const IUser = (p: P) => <Line {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></Line>;
export const ISearch = (p: P) => <Line {...p}><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></Line>;
export const IChevUp = (p: P) => <Line {...p}><path d="M6 15l6-6 6 6" /></Line>;
export const IChevDown = (p: P) => <Line {...p}><path d="M6 9l6 6 6-6" /></Line>;
export const IChevRight = (p: P) => <Line {...p}><path d="M9 6l6 6-6 6" /></Line>;
export const ICheck = (p: P) => <Line {...p}><path d="M5 12.5l4.5 4.5L19 7" /></Line>;
export const IPower = (p: P) => <Line {...p}><path d="M12 3v8M7 6a7 7 0 1 0 10 0" /></Line>;
export const IGear = (p: P) => <Line {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></Line>;
export const IBell = (p: P) => <Line {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0" /></Line>;

// ---- system tray
export const IWifi = (p: P) => <Line {...p}><path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0" /><circle cx="12" cy="19.2" r="0.9" fill="currentColor" /></Line>;
export const IVolume = (p: P) => <Line {...p}><path d="M4 10h3l5-4v12l-5-4H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></Line>;
export const IVolumeOff = (p: P) => <Line {...p}><path d="M4 10h3l5-4v12l-5-4H4z" /><path d="M16 9l5 6M21 9l-5 6" /></Line>;
export function IBattery({ size = 20 }: P) {
  return (
    <svg width={size * 1.3} height={size} viewBox="0 0 30 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden style={{ flex: 'none', display: 'block' }}>
      <rect x="2" y="7" width="23" height="11" rx="2.5" /><path d="M27.5 10.5v4" strokeLinecap="round" />
      <rect x="4.5" y="9.5" width="13" height="6" rx="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

// ---- meeting controls
export const IMic = (p: P) => <Line {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" /></Line>;
export function IMicOff({ size = 20, color = 'currentColor' }: P) {
  return <Line size={size} color={color}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" /><path d="M3.5 3.5l17 17" stroke="#e5484d" strokeWidth={2.4} /></Line>;
}
export const IVideo = (p: P) => <Line {...p}><rect x="3" y="6.5" width="12.5" height="11" rx="2" /><path d="M15.5 10.5l5-3v9l-5-3" /></Line>;
export function IVideoOff({ size = 20, color = 'currentColor' }: P) {
  return <Line size={size} color={color}><rect x="3" y="6.5" width="12.5" height="11" rx="2" /><path d="M15.5 10.5l5-3v9l-5-3" /><path d="M3 3.5l17 17" stroke="#e5484d" strokeWidth={2.4} /></Line>;
}
export const IPeople = (p: P) => <Line {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8" /></Line>;
export const IShield = (p: P) => <Line {...p}><path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></Line>;
export const IChat = (p: P) => <Line {...p}><path d="M4 5h16v11H9l-5 4z" /></Line>;
export const IShare = (p: P) => <Line {...p}><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M12 14V8M9 11l3-3 3 3M8 21h8" /></Line>;
export const IRecord = (p: P) => <Line {...p}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.5" fill="currentColor" /></Line>;
export const ISmile = (p: P) => <Line {...p}><circle cx="12" cy="12" r="8.5" /><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0" /><circle cx="9" cy="10" r="0.8" fill="currentColor" /><circle cx="15" cy="10" r="0.8" fill="currentColor" /></Line>;
export const IGrid = (p: P) => <Line {...p}><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></Line>;
export const IPopOut = (p: P) => <Line {...p}><path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></Line>;

// ---- app icons (our own drawings)

/** The start button: four rounded petals around a dot (our own design). */
export function StartGlyph({ size = 24 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ display: 'block' }}>
      <defs>
        <linearGradient id="av-start" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5fd0ff" /><stop offset="1" stopColor="#1f6fe0" /></linearGradient>
      </defs>
      <path d="M11 2.5C6 2.5 2.5 6 2.5 11H11z M13 2.5c5 0 8.5 3.5 8.5 8.5H13z M2.5 13c0 5 3.5 8.5 8.5 8.5V13z M21.5 13c0 5-3.5 8.5-8.5 8.5V13z" fill="url(#av-start)" />
      <circle cx="12" cy="12" r="2.2" fill="#fff" />
    </svg>
  );
}

/**
 * Google Chrome style icon, drawn by us at the owner's request: a red,
 * yellow and green ring (the "pinwheel" pieces) around a white ring and a
 * blue middle. One piece is drawn and turned 3 times.
 */
export function ChromeLogo({ size = 24 }: P) {
  const piece = 'M20 12 L36.12 12 A18 18 0 0 0 5.01 10.04 L13.07 24 Z';
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ display: 'block', flex: 'none' }}>
      <path d={piece} fill="#ea4335" />
      <path d={piece} fill="#fbbc04" transform="rotate(120 20 20)" />
      <path d={piece} fill="#34a853" transform="rotate(240 20 20)" />
      <circle cx="20" cy="20" r="8.6" fill="#fff" />
      <circle cx="20" cy="20" r="6.8" fill="#1a73e8" />
    </svg>
  );
}

/** Zoom style icon, drawn by us at the owner's request: a white video camera in a blue rounded square. */
export function ZoomMark({ size = 24 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ display: 'block', flex: 'none' }}>
      <rect x="1" y="1" width="38" height="38" rx="10" fill="#0b5cff" />
      <rect x="7.5" y="13" width="17" height="14" rx="3.5" fill="#fff" />
      <path d="M26 17.6l5.6-3.9c.8-.55 1.9 0 1.9 1v10.6c0 1-1.1 1.55-1.9 1L26 22.4z" fill="#fff" />
    </svg>
  );
}

/** Little site icons for Chrome's bookmarks bar and tabs (our own drawings). */
export function Favicon({ kind, size = 16 }: { kind: FaviconKind; size?: number }) {
  if (kind === 'zoom') return <ZoomMark size={size} />;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden style={{ display: 'block', flex: 'none' }}>
      {kind === 'weather' && <><circle cx="8" cy="8" r="7.5" fill="#4a90e2" /><circle cx="8" cy="8" r="3.4" fill="#ffd24a" /><path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M3.6 12.4l1.1-1.1M11.3 4.7l1.1-1.1" stroke="#ffd24a" strokeWidth="1.2" strokeLinecap="round" /></>}
      {kind === 'recipes' && <><rect x="0.5" y="0.5" width="15" height="15" rx="3.5" fill="#e8772e" /><path d="M3 7.5h10v3.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#fff" /><path d="M2 7.5h12" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" /><path d="M6 3.5q1 1 0 2.4M9.5 3.5q1 1 0 2.4" stroke="#fff" strokeWidth="1.1" fill="none" strokeLinecap="round" /></>}
      {kind === 'church' && <><rect x="0.5" y="0.5" width="15" height="15" rx="3.5" fill="#6d4bc4" /><path d="M8 2.2v3.2M6.6 3.5h2.8" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" /><path d="M3.5 13.5V9L8 5.8 12.5 9v4.5z" fill="#fff" /><rect x="7" y="10.3" width="2" height="3.2" fill="#6d4bc4" /></>}
      {kind === 'music' && <><circle cx="8" cy="8" r="7.5" fill="#e5484d" /><path d="M6.5 11V4.6l4.5-1.1v6" stroke="#fff" strokeWidth="1.3" fill="none" strokeLinejoin="round" /><circle cx="5.3" cy="11" r="1.6" fill="#fff" /><circle cx="9.8" cy="9.6" r="1.6" fill="#fff" /></>}
      {kind === 'page' && <><circle cx="8" cy="8" r="6.8" fill="none" stroke="#5f6368" strokeWidth="1.3" /><path d="M1.5 8h13M8 1.2c-3 3.6-3 10 0 13.6M8 1.2c3 3.6 3 10 0 13.6" stroke="#5f6368" strokeWidth="1.1" fill="none" /></>}
    </svg>
  );
}

/** A Notepad icon (a little blue notebook). */
export function NotepadIcon({ size = 48 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden style={{ display: 'block', flex: 'none' }}>
      <rect x="9" y="6" width="30" height="37" rx="3" fill="#fff" stroke="#8aa4c8" strokeWidth="1.5" />
      <rect x="9" y="6" width="30" height="8" rx="3" fill="#3b82d6" />
      <path d="M15 21h18M15 27h18M15 33h12" stroke="#8aa4c8" strokeWidth="2" strokeLinecap="round" />
      <path d="M15 4v6M22 4v6M29 4v6" stroke="#2c5f9e" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Chrome's offline dinosaur, our own blocky drawing (# = a pixel). */
const DINO = [
  '..........########',
  '.........##.######',
  '.........#########',
  '.........#########',
  '.........#####....',
  '.........########.',
  '#.......#####.....',
  '#......#######....',
  '##....#########...',
  '###..#######.#....',
  '############......',
  '.##########.......',
  '..#########.......',
  '...#######........',
  '....###.##........',
  '....##...#........',
  '....#....#........',
  '....##...##.......',
];
export function Dino({ size = 80 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden style={{ display: 'block' }} shapeRendering="crispEdges">
      {DINO.flatMap((row, y) => [...row].map((ch, x) => (ch === '#' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#535353" /> : null)))}
    </svg>
  );
}

/** A yellow folder (two-tone, like a desktop folder icon). */
export function FolderIcon({ size = 48 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden style={{ display: 'block', flex: 'none' }}>
      <path d="M4 10a3 3 0 0 1 3-3h11l4 4h19a3 3 0 0 1 3 3v3H4z" fill="#e8a723" />
      <path d="M4 16h40v22a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#ffc94a" />
      <path d="M4 16h40v3H4z" fill="#ffd977" />
    </svg>
  );
}

/** The recycle bin (a see-through bin with paper in it). */
export function BinIcon({ size = 48, full = true }: P & { full?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden style={{ display: 'block', flex: 'none' }}>
      {full && <path d="M15 12l6-5 5 4 7-3 2 6z" fill="#fff" stroke="#9aa7b8" />}
      <path d="M10 13h28l-3 28a3 3 0 0 1-3 2.7H16a3 3 0 0 1-3-2.7z" fill="rgba(220,235,250,0.85)" stroke="#7d8fa6" strokeWidth="1.5" />
      <path d="M18 19l1 19M24 19v19M30 19l-1 19" stroke="#9aa7b8" strokeWidth="1.5" />
      <rect x="8" y="11" width="32" height="4" rx="2" fill="#c9d6e5" stroke="#7d8fa6" />
    </svg>
  );
}

/** A monitor ("This PC"). */
export function PcIcon({ size = 48 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden style={{ display: 'block', flex: 'none' }}>
      <rect x="5" y="8" width="38" height="25" rx="2.5" fill="#2d3b4f" />
      <rect x="7.5" y="10.5" width="33" height="20" rx="1" fill="#4fb2ff" />
      <path d="M7.5 26c8-6 16-9 33-8v12.5h-33z" fill="#2b86e0" />
      <path d="M20 33h8l2 6H18z" fill="#8c9aae" /><rect x="14" y="39" width="20" height="3" rx="1.5" fill="#6d7b8f" />
    </svg>
  );
}

/** A file icon by extension (a page with a coloured band). */
export function FileIcon({ name, size = 20 }: { name: string; size?: number }) {
  const ext = (name.split('.').pop() ?? '').toLowerCase();
  const color = /ppt/.test(ext) ? '#d35230' : /xls/.test(ext) ? '#1d7044' : /doc|txt/.test(ext) ? '#2b5fb8' : /zip/.test(ext) ? '#8a6d1f' : /jpg|png|gif/.test(ext) ? '#7b4bd1' : '#6b7280';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ display: 'block', flex: 'none' }}>
      <path d="M6 2.5h8l4.5 4.5v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-17.5a1 1 0 0 1 1-1z" fill="#fff" stroke="#9aa3af" />
      <path d="M14 2.5V7h4.5" fill="#e5e7eb" stroke="#9aa3af" />
      <rect x="3" y="12" width="12" height="6.5" rx="1" fill={color} />
      <text x="9" y="17" textAnchor="middle" fontSize="4.6" fontWeight="700" fill="#fff" fontFamily="Segoe UI, Arial, sans-serif">{ext.slice(0, 4).toUpperCase()}</text>
    </svg>
  );
}

/** A mouse pointer (for teammates' remote cursors). */
export function Cursor({ color }: { color: string }) {
  return (
    <svg width="22" height="26" viewBox="0 0 22 26" aria-hidden style={{ display: 'block' }}>
      <path d="M2 2l17 10.5-7.5 1.5 4.5 8.5-3.2 1.7-4.5-8.6L2 21z" fill={color} stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
