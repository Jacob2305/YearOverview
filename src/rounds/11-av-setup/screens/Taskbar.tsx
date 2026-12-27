// The laptop's taskbar (start button, search box, pinned apps with "open"
// marks, system tray, clock and date) and the start menu.
import type { ReactNode } from 'react';
import { findItem } from '../logic/files';
import { openFile, openFolder } from './Desktop';
import { ChromeLogo, FileIcon, FolderIcon, IBattery, IBell, IChevRight, IChevUp, IGear, IPower, ISearch, IVolume, IWifi, NotepadIcon, StartGlyph, ZoomMark } from './icons';
import { g, type Ui } from './parts';

export const taskbarCss = `
.tb { position: absolute; left: 0; right: 0; bottom: 0; height: 48px; z-index: 20; display: flex; align-items: center; background: rgba(28,30,40,0.88); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); border-top: 1px solid rgba(255,255,255,0.08); color: #fff; }
.tb-mid { position: absolute; left: 50%; top: 0; height: 48px; transform: translateX(-50%); display: flex; align-items: center; gap: 4px; }
.tb-app { position: relative; width: 44px; height: 40px; justify-content: center; border-radius: 6px !important; }
.tb-app:hover, .tb-app:active, .tb-app.on { background: rgba(255,255,255,0.1) !important; }
.tb-app .pip { position: absolute; bottom: 2px; left: 50%; width: 6px; height: 3px; margin-left: -3px; border-radius: 2px; background: #9aa0a6; }
.tb-app.on .pip { width: 16px; margin-left: -8px; background: #6cb6ff; }
.tb-search { width: 210px; height: 34px; padding: 0 12px !important; gap: 8px !important; border-radius: 17px !important; background: rgba(255,255,255,0.09) !important; border: 1px solid rgba(255,255,255,0.12) !important; color: #d0d3da; font-size: 13px; }
.tb-tray { margin-left: auto; display: flex; align-items: center; height: 48px; padding-right: 6px; gap: 2px; }
.tb-tray button { height: 40px; padding: 0 8px !important; border-radius: 6px !important; gap: 8px !important; }
.tb-tray button:hover, .tb-tray button:active { background: rgba(255,255,255,0.1) !important; }
.tb-clock { flex-direction: column; align-items: flex-end !important; justify-content: center; gap: 0 !important; font-size: 12px; line-height: 1.3 !important; }
.sm { position: absolute; left: 50%; bottom: 56px; width: 640px; height: 590px; margin-left: -320px; z-index: 30; border-radius: 10px; background: rgba(36,38,48,0.96); backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px); border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 16px 48px rgba(0,0,0,0.55); color: #fff; display: flex; flex-direction: column; animation: av-up 0.15s ease-out; }
.sm-search { margin: 24px 32px 8px; height: 36px; display: flex; align-items: center; gap: 10px; padding: 0 14px; border-radius: 18px; background: rgba(255,255,255,0.08); border-bottom: 2px solid #6cb6ff; color: #aab; font-size: 13px; }
.sm-head { display: flex; align-items: center; justify-content: space-between; margin: 14px 40px 6px; font-weight: 600; font-size: 14px; }
.sm-head button { height: 28px; padding: 0 10px !important; border-radius: 4px !important; background: rgba(255,255,255,0.08) !important; font-size: 12px; }
.sm-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; margin: 0 28px; }
.sm-app { height: 84px; flex-direction: column; justify-content: center; gap: 6px !important; border-radius: 6px !important; font-size: 12px; text-align: center !important; }
.sm-app:hover, .sm-app:active { background: rgba(255,255,255,0.08) !important; }
.sm-app .em { font-size: 30px; line-height: 1; }
.sm-rec { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin: 0 28px; }
.sm-rec button { height: 48px; padding: 0 12px !important; border-radius: 6px !important; gap: 12px !important; font-size: 12px; }
.sm-rec button:hover, .sm-rec button:active { background: rgba(255,255,255,0.08) !important; }
.sm-rec small { display: block; color: #9aa; font-size: 11px; }
.sm-foot { margin-top: auto; height: 64px; display: flex; align-items: center; justify-content: space-between; padding: 0 40px; background: rgba(0,0,0,0.2); border-top: 1px solid rgba(255,255,255,0.08); border-radius: 0 0 10px 10px; font-size: 13px; }
.sm-foot button { height: 40px; padding: 0 12px !important; border-radius: 6px !important; gap: 10px !important; }
.sm-foot button:hover, .sm-foot button:active { background: rgba(255,255,255,0.08) !important; }
`;

export function Taskbar({ ui }: { ui: Ui }) {
  const { c, pc } = ui;
  const d = c.desktop;
  const inZoom = pc.loc === 'meeting' || pc.loc === 'bait';
  const startOpen = ui.sheet?.k === 'start';
  const explorerOpen = ui.sheet?.k === 'folder';
  const openBrowser = () => ui.act({ type: 'loc', loc: 'browser' });
  const app = (key: string, label: string, icon: ReactNode, open: boolean, focused: boolean, tap: () => void) => (
    <button key={key} className={g(ui, key === 'tbBrowser' ? 'browser' : key, `tb-app${focused ? ' on' : ''}`)} onClick={tap} aria-label={label} title={label}>
      {icon}{open && <span className="pip" />}
    </button>
  );
  return (
    <div className="tb">
      <div className="tb-mid">
        <button className={`tb-app${startOpen ? ' on' : ''}`} onClick={() => ui.open(startOpen ? null : { k: 'start' })} aria-label="Start"><StartGlyph size={24} /></button>
        <button className="tb-search" onClick={() => ui.open({ k: 'start' })}><ISearch size={16} /> {d.searchText}</button>
        {app('explorer', d.explorerName, <FolderIcon size={26} />, explorerOpen, explorerOpen, () => openFolder(ui, []))}
        {app('tbBrowser', d.chromeName, <ChromeLogo size={26} />, pc.loc !== 'desktop', pc.loc === 'browser', openBrowser)}
        {/* Zoom: in a meeting it is already open; otherwise the app's sign-in (a dead end) */}
        {app('zoom', c.appName, <ZoomMark size={26} />, inZoom || ui.zoomApp, inZoom || ui.zoomApp, () => { if (!inZoom) ui.setZoomApp(true); })}
        {ui.note && app('notepad', d.notepadName, <NotepadIcon size={26} />, true, true, () => {})}
        {ui.opened && app('opened', ui.opened.path[ui.opened.path.length - 1], <FileIcon name={ui.opened.path[ui.opened.path.length - 1]} size={26} />, true, true, () => {})}
        {app('settings', d.settingsName, <span style={{ color: '#cfd3da' }}><IGear size={24} /></span>, false, false, () => ui.toast(d.settingsNope))}
      </div>
      <div className="tb-tray">
        <button aria-label="Show hidden icons"><IChevUp size={16} /></button>
        <button onClick={() => ui.toast(d.trayNope)} aria-label="Network, volume, battery"><IWifi size={17} /><IVolume size={17} /><IBattery size={16} /></button>
        <button className="tb-clock" aria-label="Clock"><span>{ui.clock}</span><span>{c.vm.date}</span></button>
        <button aria-label="Notifications"><IBell size={16} /></button>
      </div>
    </div>
  );
}

export function StartMenu({ ui }: { ui: Ui }) {
  const { c, pc } = ui;
  const d = c.desktop;
  const go = (f: () => void) => () => { ui.open(null); f(); };
  const apps: { name: string; icon: ReactNode; tap: () => void; glowId?: string }[] = [
    { name: d.chromeName, icon: <ChromeLogo size={32} />, tap: go(() => ui.act({ type: 'loc', loc: 'browser' })), glowId: 'browser' },
    { name: d.zoomName, icon: <ZoomMark size={32} />, tap: go(() => { if (pc.loc !== 'meeting' && pc.loc !== 'bait') ui.setZoomApp(true); }) },
    { name: d.explorerName, icon: <FolderIcon size={32} />, tap: () => openFolder(ui, []) },
    { name: d.notepadName, icon: <NotepadIcon size={32} />, tap: go(() => openFile(ui, d.startRecent[0])) },
    { name: d.settingsName, icon: <span style={{ color: '#cfd3da' }}><IGear size={30} /></span>, tap: () => ui.toast(d.settingsNope) },
    ...d.jokeApps.map((a) => ({ name: a.name, icon: <span className="em">{a.icon}</span>, tap: () => ui.toast(a.nope) })),
  ];
  // Recommended: files from content (their folder is shown under the name).
  const recent = d.startRecent.filter((p) => findItem(c.fs, p)).map((p) => ({ path: p, file: p[p.length - 1], where: p[p.length - 2] ?? d.thisPc }));
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, zIndex: 29 }} onClick={() => ui.open(null)} />
      <div className="sm" role="menu" data-sheet="">
        <div className="sm-search"><ISearch size={16} /> {d.startSearch}</div>
        <div className="sm-head"><span>{d.startPinned}</span><button>{d.startAll} <IChevRight size={12} /></button></div>
        <div className="sm-grid">
          {apps.map((a) => (
            <button key={a.name} className={a.glowId ? g(ui, a.glowId, 'sm-app') : 'sm-app'} onClick={a.tap}>{a.icon}<span>{a.name}</span></button>
          ))}
        </div>
        <div className="sm-head" style={{ marginTop: 18 }}><span>{d.startRecommended}</span></div>
        <div className="sm-rec">
          {recent.map((r) => (
            <button key={r.path.join('/')} onClick={go(() => openFile(ui, r.path))}><FileIcon name={r.file} size={28} /><span>{r.file}<small>{r.where}</small></span></button>
          ))}
        </div>
        <div className="sm-foot">
          <button><span style={{ width: 32, height: 32, borderRadius: '50%', background: '#5865f2', display: 'grid', placeItems: 'center', fontWeight: 700 }}>AV</span>{c.vm.user}</button>
          <button onClick={() => ui.toast(d.powerNope)} aria-label="Power"><IPower size={18} /></button>
        </div>
      </div>
    </>
  );
}
