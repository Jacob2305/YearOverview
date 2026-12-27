// Windows for files that are not text: Photos, Media Player (video and
// music), PowerPoint, Word, Excel, a PDF reader, an installer that never
// finishes, a .zip listing and "How do you want to open this file?". All of
// them are useless on purpose: something to look at, a joke line, nothing
// that helps. Private to this phone (like Notepad). Which window a file
// opens, its drawing, its lines and its joke all come from content.ts.
import { useState, type CSSProperties, type ReactNode } from 'react';
import type { OpenKind, PicKind, SceneKind } from '../content';
import { extOf, findItem, openResult, pickFor } from '../logic/files';
import { Scene } from './art';
import { FileIcon } from './icons';
import { WinWindow, type Ui } from './parts';

export const filesCss = `
.fv-joke { flex: none; padding: 8px 14px; background: #fff4ce; color: #5c4400; border-bottom: 1px solid #f0dc9a; font-size: 14px; }
.fv-tools { flex: none; height: 44px; display: flex; align-items: center; gap: 4px; padding: 0 10px; font-size: 13px; }
.fv-tools button { height: 32px; padding: 0 12px !important; border-radius: 4px !important; }
.fv-tools button:hover, .fv-tools button:active { background: rgba(128,128,128,0.2) !important; }
.fv-status { flex: none; height: 28px; display: flex; align-items: center; gap: 20px; padding: 0 12px; font-size: 12px; }
.fv-play { width: 44px; height: 44px; justify-content: center; border-radius: 50% !important; background: #fff !important; color: #111; font-size: 18px; }
.fv-bar { flex: 1; height: 4px; border-radius: 2px; background: #555; position: relative; }
.fv-bar i { position: absolute; left: 0; top: -4px; width: 12px; height: 12px; border-radius: 50%; background: #fff; }
.fv-slide { position: absolute; inset: 0; margin: auto; width: 576px; height: 324px; background: #fff; box-shadow: 0 2px 10px rgba(0,0,0,0.25); display: flex; flex-direction: column; justify-content: center; gap: 22px; padding: 0 48px; }
.fv-ph { border: 1.5px dashed #b9b9b9; padding: 14px; text-align: center; color: #333; }
.fv-ph.grey { color: #8a8a8a; }
.fv-grid { border-collapse: collapse; font-size: 13px; background: #fff; }
.fv-grid td, .fv-grid th { border: 1px solid #e1e1e1; height: 26px; min-width: 86px; padding: 0 6px; white-space: nowrap; text-align: left; }
.fv-grid th { background: #f3f3f3; color: #555; font-weight: 400; text-align: center; min-width: 40px; }
.fv-prog { height: 18px; border: 1px solid #bcbcbc; background: #e6e6e6; border-radius: 2px; overflow: hidden; }
.fv-prog i { display: block; height: 100%; background: #06b025; transition: width 0.3s linear; }
`;

/** Big windows sit where Notepad does; small ones (Setup, Open with) in the middle. */
const BIG: CSSProperties = { left: 220, top: 36, width: 840, height: 600, zIndex: 10 };
const SMALL: CSSProperties = { left: 390, top: 170, width: 500, height: 330, zIndex: 10 };

/** The window for the file in ui.opened. */
export function FileWindow({ ui }: { ui: Ui }) {
  const { c } = ui;
  const opened = ui.opened;
  const file = opened ? findItem(c.fs, opened.path) : null;
  if (!opened || !file) return null;
  const r = openResult(file, c.extOpens, c.extNope, c.text.fileNope);
  if (r.notepad) return null;
  const v = c.viewer;
  const close = () => ui.setOpened(null);
  const app: OpenKind = r.app;
  const title = `${file.name} - ${v.apps[app]}`;
  const icon = <FileIcon name={file.name} size={16} />;
  const pic: PicKind = file.pic ?? pickFor(file.name, v.pics);
  const lines = file.shows;
  const toolNope = () => ui.toast(v.toolNope);
  const win = (children: ReactNode, opts: { dark?: boolean; small?: boolean; bg?: string } = {}) => (
    <WinWindow sheet title={title} icon={icon} dark={opts.dark} onClose={close} onMax={() => {}} closeLabel={c.text.close}
      style={{ ...(opts.small ? SMALL : BIG), background: opts.bg }}>
      {children}
    </WinWindow>
  );
  const joke = r.message ? <div className="fv-joke">{r.message}</div> : null;

  if (app === 'photo') return win(<>
    <div className="fv-tools" style={{ background: '#202020', color: '#eee' }}>
      {v.photoTools.map((t) => <button key={t} onClick={toolNope}>{t}</button>)}
    </div>
    <div style={{ flex: 1, minHeight: 0, background: '#1a1a1a', display: 'grid', placeItems: 'center', padding: 16 }}>
      <div style={{ width: 640, height: 400 }}><Pic kind={pic} /></div>
    </div>
    <div className="fv-status" style={{ background: '#202020', color: '#bbb' }}><span>{file.name}</span><span style={{ marginLeft: 'auto' }}>{r.message}</span></div>
  </>, { dark: true });

  if (app === 'video' || app === 'music') return <MediaWindow ui={ui} win={win} music={app === 'music'} pic={pic} message={r.message} />;

  if (app === 'slides') {
    const text = lines ?? v.slideDefault;
    return win(<>
      <div className="fv-tools" style={{ background: '#c43e1c', color: '#fff', fontWeight: 600 }}>{v.apps.slides} · {v.readOnly}</div>
      {joke}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', background: '#e6e6e6' }}>
        <div style={{ width: 120, flex: 'none', padding: 10, background: '#f3f3f3', borderRight: '1px solid #d6d6d6' }}>
          <div style={{ width: 96, height: 54, background: '#fff', border: '2px solid #c43e1c', fontSize: 6, padding: 4, overflow: 'hidden', color: '#555' }}>{text[0]}</div>
        </div>
        <div style={{ flex: 1, position: 'relative' }}>
          <div className="fv-slide">
            {text.map((t, i) => (
              <div key={i} className={`fv-ph${t.startsWith('Click to') ? ' grey' : ''}`} style={{ fontSize: i === 0 ? 30 : 18 }}>{t || '\u00a0'}</div>
            ))}
          </div>
        </div>
      </div>
      <div className="fv-status" style={{ background: '#f3f3f3', color: '#555', borderTop: '1px solid #ddd' }}>{v.slideCount}</div>
    </>);
  }

  if (app === 'doc' || app === 'pdf') {
    const text = lines ?? (app === 'doc' ? v.docDefault : v.pdfDefault);
    const words = text.join(' ').split(/\s+/).filter((w) => /\w/.test(w)).length;
    return win(<>
      <div className="fv-tools" style={{ background: app === 'doc' ? '#185abd' : '#3b3b3b', color: '#fff', fontWeight: 600 }}>
        {v.apps[app]}{app === 'doc' ? ` · ${v.readOnly}` : ''}
      </div>
      {joke}
      <div style={{ flex: 1, minHeight: 0, background: app === 'doc' ? '#e9e9e9' : '#525659', overflow: 'hidden', paddingTop: 20 }}>
        <div style={{ width: 460, minHeight: 520, margin: '0 auto', background: '#fff', padding: '44px 48px', boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
          whiteSpace: 'pre-wrap', fontFamily: app === 'pdf' ? 'Consolas, "Courier New", monospace' : 'Calibri, "Segoe UI", Arial, sans-serif', fontSize: 15, color: '#222' }}>
          {text.map((t, i) => <div key={i} style={i === 0 ? { fontWeight: 700, fontSize: 18 } : undefined}>{t || '\u00a0'}</div>)}
        </div>
      </div>
      <div className="fv-status" style={{ background: '#f3f3f3', color: '#555', borderTop: '1px solid #ddd' }}>{app === 'doc' ? v.docCount(words) : v.pdfPages}</div>
    </>);
  }

  if (app === 'sheet') {
    const text = lines ?? v.sheetDefault;
    return win(<>
      <div className="fv-tools" style={{ background: '#107c41', color: '#fff', fontWeight: 600 }}>{v.apps.sheet} · {v.readOnly}</div>
      {joke}
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', background: '#fff' }}>
        <table className="fv-grid">
          <thead><tr><th />{v.sheetCols.map((col) => <th key={col}>{col}</th>)}</tr></thead>
          <tbody>
            {Array.from({ length: v.sheetRows }, (_, row) => (
              <tr key={row}><th>{row + 1}</th>{v.sheetCols.map((col, k) => <td key={col}>{k === 0 ? text[row] ?? '' : ''}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </>);
  }

  if (app === 'installer') return <Installer ui={ui} win={win} title={lines?.[0] ?? v.installTitle(file.name)} message={r.message} at={opened.at} />;

  if (app === 'zip') {
    const inside = lines ?? v.zipDefault;
    return win(<>
      <div className="fv-tools" style={{ background: '#f9f9f9', borderBottom: '1px solid #e5e5e5' }}>
        <button onClick={() => ui.toast(r.message)} style={{ fontWeight: 600 }}>📦 {v.zipExtract}</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', background: '#fff', fontSize: 13 }}>
        {inside.map((name) => (
          <button key={name} className="x-row" style={{ gridTemplateColumns: '1fr 150px' }} onClick={() => ui.toast(v.zipNope)}>
            <span className="n"><FileIcon name={name} size={20} />{name}</span><span>{extOf(name).toUpperCase()} File</span>
          </button>
        ))}
      </div>
      <div className="x-status">{v.zipItems(inside.length)}</div>
    </>);
  }

  // unknown: "How do you want to open this file?"
  return win(
    <div style={{ flex: 1, padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ fontSize: 20, fontWeight: 600 }}>{v.unknownTitle}</div>
      <div style={{ color: '#666', marginBottom: 8 }}>{file.name}</div>
      {v.unknownApps.map((a) => (
        <button key={a} className="w-btn" style={{ justifyContent: 'flex-start', height: 44 }} onClick={() => ui.toast(v.unknownNope)}>{a}</button>
      ))}
      <div style={{ marginTop: 'auto', color: '#5c4400', fontSize: 13 }}>{r.message}</div>
    </div>, { small: true });
}

type Win = (children: ReactNode, opts?: { dark?: boolean; small?: boolean; bg?: string }) => ReactNode;

/** Media Player: a still picture (or a music note) and a Play button that only ever buffers. */
function MediaWindow({ ui, win, music, pic, message }: { ui: Ui; win: Win; music: boolean; pic: PicKind; message: string }) {
  const v = ui.c.viewer;
  const [buffering, setBuffering] = useState(false); // this window only
  return <>{win(<>
    <div style={{ flex: 1, minHeight: 0, background: '#000', position: 'relative', display: 'grid', placeItems: 'center' }}>
      {music
        ? <svg viewBox="0 0 200 100" width="520" height="260" aria-hidden><text x="100" y="62" textAnchor="middle" fontSize="54" fill="#555">♪</text><path d="M10 88 H190" stroke="#3a3a3a" strokeWidth="2" /></svg>
        : <div style={{ width: 720, height: 405, opacity: 0.85 }}><Pic kind={pic} /></div>}
      {buffering && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fff', fontSize: 18 }}>
          <div style={{ textAlign: 'center' }}>
            <div className="av-spin" style={{ width: 44, height: 44, margin: '0 auto 10px', borderRadius: '50%', border: '4px solid #555', borderTopColor: '#fff' }} />
            {v.buffering}
          </div>
        </div>
      )}
    </div>
    <div style={{ flex: 'none', height: 64, display: 'flex', alignItems: 'center', gap: 14, padding: '0 16px', background: '#1f1f1f', color: '#ddd', fontSize: 13 }}>
      <button className="fv-play" onClick={() => setBuffering(true)} aria-label={v.play}>▶</button>
      <span>{v.mediaTime}</span>
      <div className="fv-bar"><i /></div>
      <span>{music ? v.musicLength : v.videoLength}</span>
    </div>
    <div className="fv-status" style={{ background: '#111', color: '#aaa' }}>{message}</div>
  </>, { dark: true })}</>;
}

/** Setup: climbs to 99%, stays there, then gives up with a useless error. Timed from when it was opened. */
function Installer({ ui, win, title, message, at }: { ui: Ui; win: Win; title: string; message: string; at: number }) {
  const v = ui.c.viewer;
  const t = Math.max(0, ui.now - at);
  const pct = Math.min(v.installStuckAt, Math.floor((t / v.installClimbMs) * v.installStuckAt));
  const failed = t >= v.installErrorMs;
  return <>{win(
    <div style={{ flex: 1, padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontSize: 18, fontWeight: 600 }}>💿 {title}</div>
      <div className="fv-prog"><i style={{ width: `${pct}%`, background: failed ? '#d13438' : undefined }} /></div>
      <div style={{ fontSize: 14, color: failed ? '#a4262c' : '#333', fontWeight: failed ? 600 : 400 }}>{failed ? v.installError : v.installStatus(pct)}</div>
      <div style={{ fontSize: 13, color: '#666' }}>{message}</div>
      <div style={{ marginTop: 'auto', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="w-btn" disabled>{v.installNext}</button>
        {failed && <button className="w-btn" onClick={() => ui.setOpened({ path: ui.opened?.path ?? [], at: ui.now })}>{v.installRetry}</button>}
        <button className="w-btn primary" onClick={() => ui.setOpened(null)}>{v.installCancel}</button>
      </div>
    </div>, { small: true })}</>;
}

const SCENES: SceneKind[] = ['ceiling', 'forehead', 'thumb', 'cooking', 'cat', 'fan', 'car', 'dark'];
const box = { width: '100%', height: '100%', display: 'block' } as const;

/** A useless picture: a camera scene (art.tsx) or one of these drawings. */
export function Pic({ kind }: { kind: PicKind }) {
  if ((SCENES as string[]).includes(kind)) return <Scene kind={kind as SceneKind} />;
  return (
    <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" style={box} role="img" aria-label={kind}>
      {kind === 'blurry' && (<g style={{ filter: 'blur(5px)' }}>
        <rect width="160" height="100" fill="#8aa1b8" />
        <ellipse cx="60" cy="60" rx="30" ry="34" fill="#c9a27c" /><ellipse cx="110" cy="55" rx="26" ry="30" fill="#7a5a44" />
        <rect x="0" y="80" width="160" height="20" fill="#5b4a3a" />
      </g>)}
      {kind === 'hallway' && (<>
        <rect width="160" height="100" fill="#141210" />
        <path d="M40 0 L65 35 L95 35 L120 0 Z" fill="#1e1b18" /><path d="M40 100 L65 65 L95 65 L120 100 Z" fill="#221e1a" />
        <rect x="65" y="35" width="30" height="30" fill="#2d2822" /><rect x="76" y="44" width="8" height="21" fill="#3d362e" />
        <rect x="70" y="30" width="20" height="3" fill="#4a5a3a" opacity="0.7" />
      </>)}
      {kind === 'snow' && (<>
        <rect width="160" height="100" fill="#cfd9e6" />
        {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={(i * 37) % 160} cy={(i * 23) % 100} r={1 + (i % 3)} fill="#fff" />)}
      </>)}
      {kind === 'sheep' && (<>
        <rect width="160" height="100" fill="#9fd27a" /><rect width="160" height="45" fill="#a7d8ff" />
        {[[62, 58], [78, 50], [94, 58], [70, 68], [88, 68]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="14" fill="#fff" />)}
        <ellipse cx="112" cy="52" rx="10" ry="12" fill="#333" />
        <rect x="103" y="47" width="8" height="5" rx="2" fill="#111" /><rect x="113" y="47" width="8" height="5" rx="2" fill="#111" /><path d="M111 49 h2" stroke="#111" strokeWidth="1.5" />
        <rect x="68" y="76" width="4" height="12" fill="#333" /><rect x="88" y="76" width="4" height="12" fill="#333" />
      </>)}
      {kind === 'cable' && (<>
        <rect width="160" height="100" fill="#d9cdb8" />
        <path d="M10 80 C 40 10, 70 90, 90 40 S 130 20, 150 70" stroke="#222" strokeWidth="5" fill="none" />
        <rect x="140" y="64" width="16" height="12" rx="2" fill="#555" /><rect x="4" y="74" width="12" height="10" rx="2" fill="#8a6d1f" />
        <text x="80" y="94" textAnchor="middle" fontSize="8" fill="#555">???</text>
      </>)}
      {kind === 'pattern' && (<>
        {['#fff', '#ff0', '#0ff', '#0f0', '#f0f', '#f00', '#00f'].map((col, i) => <rect key={col} x={i * (160 / 7)} y="0" width={160 / 7 + 0.5} height="70" fill={col} />)}
        <rect x="0" y="70" width="160" height="30" fill="#111" /><rect x="20" y="76" width="30" height="18" fill="#fff" />
      </>)}
      {kind === 'screenshot' && (<>
        <rect width="160" height="100" fill="#173a8a" />
        <rect x="20" y="14" width="120" height="70" rx="2" fill="#fff" /><rect x="20" y="14" width="120" height="8" fill="#ddd" />
        <rect x="30" y="30" width="60" height="4" fill="#ccc" /><rect x="30" y="40" width="80" height="4" fill="#ccc" />
        <path d="M100 56 l0 14 l4 -4 l3 6 l2 -1 l-3 -6 l5 0 z" fill="#fff" stroke="#000" strokeWidth="0.8" />
      </>)}
      {kind === 'scribble' && (<>
        <rect width="160" height="100" fill="#fbf6e4" />
        {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M14 ${16 + i * 11} q8 -6 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0`} stroke="#2b4aa0" strokeWidth="1.3" fill="none" />)}
      </>)}
      {kind === 'points' && (<>
        <rect width="160" height="100" fill="#fff" />
        <text x="80" y="22" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#222">THE SERMON:</text>
        {['1.', '2.', '3.', '4.', '4b.'].map((t, i) => <text key={t} x="40" y={38 + i * 13} fontSize="10" fill="#444">{t} ……………</text>)}
      </>)}
      {kind === 'countdown' && (<>
        <rect width="160" height="100" fill="#0b1630" />
        <text x="80" y="64" textAnchor="middle" fontSize="40" fontWeight="bold" fill="#fff" fontFamily="Segoe UI, Arial, sans-serif">5:00</text>
      </>)}
    </svg>
  );
}
