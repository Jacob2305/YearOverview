// The laptop's desktop: wallpaper, desktop icons (This PC, Recycle Bin,
// Google Chrome, Zoom and everything in the "Desktop" folder), the File
// Explorer window, and Notepad. The files (content.fs) are junk and
// distractions, plus instructions.txt. Folders and files open privately (on
// this phone only). Single taps open things (no double-click on a phone).
import type { ReactNode } from 'react';
import type { FsItem } from '../content';
import { extOf, findItem, isFolder, listFolder, openResult } from '../logic/files';
import { BinIcon, ChromeLogo, FileIcon, FolderIcon, IBack, IChevRight, IChevUp, IForward, IHome, ISearch, NotepadIcon, PcIcon, IRefresh, IChevDown, IDots, ZoomMark } from './icons';
import { WinWindow, g, type Ui } from './parts';

export const desktopCss = `
.d-wall { position: absolute; inset: 0; overflow: hidden;
  background:
    radial-gradient(ellipse 60% 45% at 78% 105%, rgba(255,170,110,0.85), transparent 70%),
    radial-gradient(ellipse 55% 60% at 12% 0%, rgba(90,140,255,0.55), transparent 70%),
    linear-gradient(160deg, #0a1a44 0%, #173a8a 42%, #4a3a8f 72%, #c4706a 100%); }
.d-icons { position: absolute; left: 6px; top: 6px; bottom: 54px; display: grid; grid-auto-flow: column; grid-template-rows: repeat(7, 90px); grid-auto-columns: 84px; gap: 2px; }
.d-icon { width: 84px; height: 90px; flex-direction: column; justify-content: flex-start; padding-top: 6px !important; gap: 4px !important; border-radius: 4px !important; border: 1px solid transparent !important; color: #fff; text-align: center !important; }
.d-icon:hover, .d-icon:active { background: rgba(255,255,255,0.16) !important; border-color: rgba(255,255,255,0.3) !important; }
.d-icon span { font-size: 12px; line-height: 1.2; text-shadow: 0 1px 2px #000, 0 0 4px rgba(0,0,0,0.8); overflow-wrap: anywhere; max-width: 80px; }
.x-cmd { height: 44px; flex: none; display: flex; align-items: center; gap: 4px; padding: 0 10px; border-bottom: 1px solid #e5e5e5; background: #f9f9f9; font-size: 13px; }
.x-cmd button { height: 32px; padding: 0 10px !important; border-radius: 4px !important; }
.x-cmd button:hover { background: #ececec !important; }
.x-addr { height: 44px; flex: none; display: flex; align-items: center; gap: 4px; padding: 0 8px; background: #fff; border-bottom: 1px solid #e5e5e5; }
.x-addr .nav { width: 32px; height: 32px; justify-content: center; border-radius: 4px !important; color: #555; }
.x-path { flex: 1; height: 32px; display: flex; align-items: center; gap: 6px; padding: 0 10px; border: 1px solid #d6d6d6; border-radius: 4px; font-size: 13px; color: #333; }
.x-search { width: 220px; height: 32px; display: flex; align-items: center; gap: 6px; padding: 0 10px; border: 1px solid #d6d6d6; border-radius: 4px; font-size: 13px; color: #777; }
.x-nav { width: 190px; flex: none; padding: 8px 6px; border-right: 1px solid #e5e5e5; background: #fbfbfb; font-size: 13px; overflow: hidden; }
.x-nav button { width: 100%; height: 32px; display: flex; align-items: center; gap: 8px; padding: 0 8px !important; border-radius: 4px !important; color: #333; }
.x-nav button:hover, .x-nav button:active { background: #eef3fa !important; }
.x-nav button.on { background: #e5eef9 !important; }
.x-path .crumb { height: 26px; padding: 0 4px !important; border-radius: 3px !important; }
.x-path .crumb:hover, .x-path .crumb:active { background: #e5f1fb !important; }
.x-addr .nav:hover, .x-addr .nav:active { background: #ececec !important; }
.x-list { flex: 1; min-width: 0; overflow-y: auto; overscroll-behavior: contain; font-size: 13px; }
.x-row { width: 100%; height: 34px; display: grid !important; grid-template-columns: 1fr 160px 150px 80px; align-items: center; padding: 0 12px !important; gap: 8px !important; }
.x-row:hover, .x-row:active { background: #e5f1fb !important; }
.x-row.head { color: #666; font-size: 12px; border-bottom: 1px solid #eee; height: 30px; }
.x-row .n { display: flex; align-items: center; gap: 8px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.np-menu { height: 30px; flex: none; display: flex; align-items: center; gap: 2px; padding: 0 6px; border-bottom: 1px solid #eee; font-size: 13px; }
.np-menu button { height: 26px; padding: 0 10px !important; border-radius: 4px !important; }
.np-menu button:hover, .np-menu button:active { background: #ececec !important; }
.np-text { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 12px 16px; white-space: pre-wrap; font: 16px/1.45 Consolas, 'Cascadia Mono', 'Courier New', monospace; color: #111; user-select: text; -webkit-user-select: text; }
.np-status { gap: 28px; justify-content: flex-end; }
.x-status { height: 26px; flex: none; display: flex; align-items: center; padding: 0 12px; font-size: 12px; color: #555; border-top: 1px solid #eee; background: #fbfbfb; }
`;

/** Open a file: .txt (anything with text) in Notepad, anything else in its own window (screens/Files.tsx). */
export function openFile(ui: Ui, path: string[]) {
  const file = findItem(ui.c.fs, path);
  if (!file) return;
  const r = openResult(file, ui.c.extOpens, ui.c.extNope, ui.c.text.fileNope);
  if (r.notepad) { ui.setOpened(null); ui.setNote(path); }
  else { ui.setNote(null); ui.setOpened({ path, at: ui.now }); }
}

/** Open File Explorer at a folder (from outside File Explorer). */
export const openFolder = (ui: Ui, path: string[]) => ui.open({ k: 'folder', path, back: [] });

/** The icon for a thing in the files. */
function ItemIcon({ ui, it, size }: { ui: Ui; it: FsItem; size: number }) {
  if (it.name === ui.c.desktop.trashFolder) return <BinIcon size={size} />;
  if (isFolder(it)) return <FolderIcon size={size} />;
  if (extOf(it.name) === 'txt' && size > 30) return <NotepadIcon size={size} />;
  return <FileIcon name={it.name} size={size} />;
}

/** Desktop icons and the wallpaper (always under every window). */
export function Desktop({ ui }: { ui: Ui }) {
  const { c } = ui;
  const d = c.desktop;
  const onDesk = findItem(c.fs, [d.desktopFolder])?.kids ?? [];
  const icons: { key: string; label: string; icon: ReactNode; tap: () => void }[] = [
    { key: 'pc', label: d.thisPc, icon: <PcIcon />, tap: () => openFolder(ui, []) },
    { key: 'trash', label: d.trashFolder, icon: <BinIcon />, tap: () => openFolder(ui, [d.trashFolder]) },
    { key: 'browser', label: d.chromeName, icon: <ChromeLogo size={46} />, tap: () => ui.act({ type: 'loc', loc: 'browser' }) },
    { key: 'zoom', label: d.zoomName, icon: <ZoomMark size={46} />, tap: () => ui.setZoomApp(true) },
    ...onDesk.map((it) => {
      const path = [d.desktopFolder, it.name];
      return { key: `d-${it.name}`, label: it.name, icon: <ItemIcon ui={ui} it={it} size={48} />, tap: () => (isFolder(it) ? openFolder(ui, path) : openFile(ui, path)) };
    }),
  ];
  return (
    <div className="d-wall">
      {/* soft hills and a little cross: our own wallpaper */}
      <svg viewBox="0 0 1280 720" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden>
        <path d="M0 520 C 220 440 420 600 700 520 S 1100 430 1280 500 V720 H0Z" fill="rgba(20,30,80,0.35)" />
        <path d="M0 600 C 260 540 520 660 820 590 S 1150 560 1280 600 V720 H0Z" fill="rgba(10,15,50,0.45)" />
        <g transform="translate(1088 452)" fill="rgba(255,255,255,0.18)"><rect x="-5" y="-40" width="10" height="70" rx="3" /><rect x="-24" y="-24" width="48" height="10" rx="3" /></g>
        <text x="1240" y="640" textAnchor="end" fill="rgba(255,255,255,0.55)" fontSize="22" fontFamily="Segoe UI, Arial, sans-serif" fontWeight="600">{d.wallpaperText}</text>
      </svg>
      <div className="d-icons">
        {icons.map((it) => (
          <button key={it.key} className={g(ui, it.key, 'd-icon')} onClick={it.tap} data-focus={it.key === 'browser' && ui.pc.loc === 'desktop' ? '' : undefined}>
            {it.icon}<span>{it.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Made-up but steady "date modified" and size for a file (no randomness).
function fileMeta(name: string, i: number) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const day = 1 + (h % 21), hour = 1 + (h % 12), min = h % 60;
  const ext = extOf(name);
  const type = /ppt/.test(ext) ? 'Presentation' : /xls/.test(ext) ? 'Spreadsheet' : /doc/.test(ext) ? 'Document' : ext === 'txt' ? 'Text Document'
    : ext === 'zip' ? 'Compressed Folder' : /exe|msi/.test(ext) ? 'Application' : /jpg|png|gif/.test(ext) ? `${ext.toUpperCase()} File`
    : ext === 'pdf' ? 'PDF Document' : /mp4/.test(ext) ? 'MP4 Video' : /mp3/.test(ext) ? 'MP3 Audio' : 'File';
  return { date: `11/${day + (i % 7)}/2026 ${hour}:${String(min).padStart(2, '0')} ${h % 2 ? 'PM' : 'AM'}`, type, size: `${(h % 900) + 12} KB` };
}

/** The File Explorer window at `path` ([] = This PC). Back / Up / the left list / the path bar all move around. */
export function Explorer({ ui, path, back }: { ui: Ui; path: string[]; back: string[][] }) {
  const { c } = ui;
  const d = c.desktop;
  const found = findItem(c.fs, path);
  const here = found && isFolder(found) ? found : c.fs;
  const at = here === c.fs ? [] : path;
  const title = at.length ? at[at.length - 1] : d.thisPc;
  const close = () => ui.open(null);
  const go = (p: string[]) => ui.open({ k: 'folder', path: p, back: [...back, at] });
  const goBack = () => (back.length ? ui.open({ k: 'folder', path: back[back.length - 1], back: back.slice(0, -1) }) : close());
  const goUp = () => { if (at.length) go(at.slice(0, -1)); };
  const items = listFolder(here);
  const nope = () => ui.toast(d.explorerNope);
  return (
    <WinWindow sheet title={`${title} - ${d.explorerName}`} icon={at.length === 0 ? <PcIcon size={16} /> : <ItemIcon ui={ui} it={here} size={16} />}
      onClose={close} onMax={() => {}} closeLabel={c.text.close} style={{ left: 240, top: 64, width: 880, height: 520, zIndex: 8 }}>
      <div className="x-cmd">
        <button onClick={nope}>＋ New <IChevDown size={12} /></button>
        <span style={{ width: 1, height: 24, background: '#ddd' }} />
        <button onClick={nope} aria-label="Cut">✂</button><button onClick={nope} aria-label="Copy">⧉</button><button onClick={nope} aria-label="Paste">📋</button>
        <span style={{ width: 1, height: 24, background: '#ddd' }} />
        <button onClick={nope}>⇅ Sort <IChevDown size={12} /></button>
        <button onClick={nope}>☰ View <IChevDown size={12} /></button>
        <button onClick={nope} aria-label="More"><IDots size={16} /></button>
      </div>
      <div className="x-addr">
        <button className="nav" onClick={goBack} aria-label="Back"><IBack size={16} /></button>
        <button className="nav" disabled aria-label="Forward"><IForward size={16} /></button>
        <button className="nav" onClick={goUp} disabled={!at.length} aria-label="Up"><IChevUp size={16} /></button>
        <button className="nav" aria-label="Refresh"><IRefresh size={16} /></button>
        <div className="x-path">
          <IHome size={14} />
          {[d.thisPc, ...at].map((name, k) => (
            <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IChevRight size={12} />
              <button className="crumb" onClick={() => k < at.length && go(at.slice(0, k))}>{name}</button>
            </span>
          ))}
        </div>
        <div className="x-search"><ISearch size={14} /> {d.searchText} {title}</div>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <div className="x-nav">
          <button className={at.length === 0 ? 'on' : ''} onClick={() => go([])}><PcIcon size={16} />{d.thisPc}</button>
          {(c.fs.kids ?? []).map((it) => (
            <button key={it.name} className={at[0] === it.name ? 'on' : ''} onClick={() => go([it.name])}><ItemIcon ui={ui} it={it} size={16} />{it.name}</button>
          ))}
        </div>
        <div className="x-list">
          <div className="x-row head"><span>Name</span><span>Date modified</span><span>Type</span><span>Size</span></div>
          {items.map((it, n) => {
            const p = [...at, it.name];
            const m = fileMeta(it.name, n);
            const folder = isFolder(it);
            return (
              <button key={it.name} className="x-row" onClick={() => (folder ? go(p) : openFile(ui, p))}>
                <span className="n"><ItemIcon ui={ui} it={it} size={20} />{it.name}</span>
                <span>{m.date}</span><span>{folder ? 'File folder' : m.type}</span><span>{folder ? '' : m.size}</span>
              </button>
            );
          })}
          {items.length === 0 && <div style={{ padding: '24px 0', textAlign: 'center', color: '#777' }}>{d.explorerEmpty}</div>}
        </div>
      </div>
      <div className="x-status">{d.explorerItems(items.length)}</div>
    </WinWindow>
  );
}

/** Notepad: shows a text file (read only). */
export function Notepad({ ui, path }: { ui: Ui; path: string[] }) {
  const { c } = ui;
  const d = c.desktop;
  const file = findItem(c.fs, path);
  if (!file) return null;
  return (
    <WinWindow sheet title={`${file.name} - ${d.notepadName}`} icon={<NotepadIcon size={16} />}
      onClose={() => ui.setNote(null)} onMax={() => {}} closeLabel={c.text.close} style={{ left: 300, top: 40, width: 760, height: 580, zIndex: 10 }}>
      <div className="np-menu">
        {d.notepadMenu.map((m) => <button key={m} onClick={() => ui.toast(d.notepadNope)}>{m}</button>)}
      </div>
      <div className="np-text">{file.text}</div>
      <div className="x-status np-status">{d.notepadStatus.map((x) => <span key={x}>{x}</span>)}</div>
    </WinWindow>
  );
}
