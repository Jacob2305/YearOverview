// The Google Chrome window: rounded tabs in the title bar, back / forward /
// reload, the address bar ("omnibox"), the bookmarks bar, and the pages: the
// New Tab page, two boring pages, the Zoom "Join Meeting" page for the
// Lord's Table (and the same page for the Youth Group bait), and "This site
// can't be reached" for anything typed in the address bar (and the dead
// bookmarks). (The empty Youth Group meeting itself is in Meeting.tsx.)
// Typing and the error page are private to this phone; the page is shared.
import { hostOf } from '../logic/files';
import { ChromeLogo, Dino, Favicon, IBack, IClose, IDotsV, IForward, ILock, IMicOff, IPlus, IRefresh, IStar, IVideoOff, ISearch, ZoomMark, type FaviconKind } from './icons';
import { WinWindow, g, type Ui } from './parts';

export const browserCss = `
.chrome .w-title { background: #dee1e6; }
.b-tabs { flex: 1; min-width: 0; display: flex; align-items: flex-end; gap: 2px; padding-left: 14px; height: 40px; }
.b-tab { position: relative; width: 240px; height: 34px; display: flex; align-items: center; gap: 8px; padding: 0 6px 0 12px; border-radius: 10px 10px 0 0; background: #fff; font-size: 12px; color: #1f1f1f; }
.b-tab::before, .b-tab::after { content: ''; position: absolute; bottom: 0; width: 10px; height: 10px; }
.b-tab::before { left: -10px; border-bottom-right-radius: 10px; box-shadow: 4px 4px 0 4px #fff; }
.b-tab::after { right: -10px; border-bottom-left-radius: 10px; box-shadow: -4px 4px 0 4px #fff; }
.b-tab .t { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.b-tab button, .b-newtab { width: 28px; height: 28px; justify-content: center; border-radius: 50% !important; }
.b-newtab { margin: 0 0 3px 10px; }
.b-tab button:hover, .b-newtab:hover, .b-newtab:active { background: rgba(0,0,0,0.08) !important; }
.b-bar { flex: none; height: 44px; display: flex; align-items: center; gap: 2px; padding: 0 8px; background: #fff; }
.b-nav { width: 36px; height: 36px; justify-content: center; border-radius: 50% !important; color: #474747; }
.b-nav:hover, .b-nav:active { background: #eef0f3 !important; }
.b-url { flex: 1; height: 36px; display: flex; align-items: center; gap: 10px; padding: 0 10px 0 14px !important; margin: 0 6px !important; border-radius: 18px !important; background: #f1f3f4 !important; color: #1f1f1f; font-size: 14px; }
.b-url.on { background: #fff !important; box-shadow: 0 0 0 2px #1a73e8; }
.b-url .host { color: #1f1f1f; } .b-url .path, .b-url .ph { color: #5f6368; }
.b-url .ic { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; background: #fff; color: #474747; flex: none; }
.b-caret { display: inline-block; width: 1.5px; height: 17px; vertical-align: middle; background: #1a73e8; animation: b-blink 1s steps(1) infinite; }
@keyframes b-blink { 50% { opacity: 0; } }
.b-me { width: 28px; height: 28px; margin: 0 4px; border-radius: 50%; background: #1a73e8; color: #fff; display: grid; place-items: center; font-size: 11px; font-weight: 700; }
.b-bms { flex: none; height: 32px; display: flex; align-items: center; gap: 2px; padding: 0 8px; background: #fff; border-bottom: 1px solid #dadce0; font-size: 12px; }
.b-bm { height: 28px; padding: 0 9px !important; border-radius: 14px !important; gap: 7px !important; color: #1f1f1f; white-space: nowrap; }
.b-bm:hover, .b-bm:active { background: #eef0f3 !important; }
.b-bm.on { background: #e3ecfa !important; }
.b-page { flex: 1; min-height: 0; overflow: hidden; position: relative; background: #fff; }
.nt { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; padding-top: 90px; background: #fff; }
.nt-word { font: 400 88px/1 'Product Sans', 'Segoe UI', Arial, sans-serif; letter-spacing: -3px; }
.nt-search { width: 580px; height: 46px; display: flex; align-items: center; gap: 12px; padding: 0 20px !important; margin-top: 30px !important; border-radius: 23px !important; background: #fff !important; border: 1px solid #dfe1e5 !important; box-shadow: 0 1px 6px rgba(32,33,36,0.18) !important; color: #70757a; font-size: 15px; }
.nt-tiles { display: flex; gap: 12px; margin-top: 36px; }
.nt-tile { width: 112px; height: 112px; flex-direction: column; justify-content: center; gap: 10px !important; border-radius: 8px !important; font-size: 13px; color: #1f1f1f; text-align: center !important; }
.nt-tile:hover, .nt-tile:active { background: rgba(0,0,0,0.05) !important; }
.nt-tile .ic { width: 52px; height: 52px; border-radius: 50%; background: #f1f3f4; display: grid; place-items: center; }
.ns { position: absolute; inset: 0; padding: 90px 0 0 230px; background: #fff; color: #202124; font-size: 15px; }
.ns h1 { margin: 34px 0 14px; font-size: 26px; font-weight: 400; color: #202124; }
.ns ul { margin: 6px 0 0; padding-left: 26px; color: #3c4043; line-height: 1.8; }
.ns .code { margin-top: 18px; font-size: 12px; color: #5f6368; letter-spacing: 0.5px; }
.ns .reload { height: 36px; margin-top: 36px !important; padding: 0 20px !important; border-radius: 18px !important; background: #1a73e8 !important; color: #fff; font-weight: 600 !important; }
.vw-nav { height: 60px; display: flex; align-items: center; gap: 28px; padding: 0 32px; background: #fff; border-bottom: 1px solid #e6e8eb; font-size: 14px; color: #39394d; }
.vw-nav .brand { display: flex; align-items: center; gap: 8px; font-size: 26px; font-weight: 800; color: #0b5cff; letter-spacing: -1px; }
.vw-nav .r { margin-left: auto; display: flex; gap: 22px; align-items: center; }
.vw-nav .r span:last-child { padding: 7px 16px; border-radius: 8px; background: #0b5cff; color: #fff; font-weight: 600; }
.vw-card { position: absolute; left: 50%; top: 42px; width: 900px; margin-left: -450px; display: flex; gap: 32px; padding: 28px; background: #fff; border-radius: 14px; box-shadow: 0 4px 24px rgba(0,0,0,0.1); }
.vw-prev { width: 420px; height: 270px; flex: none; position: relative; border-radius: 10px; background: #232333; color: #c8c8d4; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; }
.vw-prev .ctl { position: absolute; bottom: 12px; display: flex; gap: 12px; }
.vw-prev .ctl span { width: 44px; height: 44px; border-radius: 50%; background: rgba(255,255,255,0.12); display: grid; place-items: center; color: #fff; }
.vw-field { margin-top: 12px; }
.vw-field label { display: block; font-size: 12px; color: #6e7680; margin-bottom: 4px; font-weight: 600; }
.vw-field div { height: 40px; display: flex; align-items: center; padding: 0 12px; border: 1px solid #ccd0d5; border-radius: 8px; font-size: 15px; color: #222; background: #fafbfc; }
.vw-join { width: 100%; height: 48px; justify-content: center; margin-top: 18px !important; border-radius: 10px !important; background: #0b5cff !important; color: #fff; font-size: 17px; font-weight: 700 !important; }
.vw-join:active { background: #0948cc !important; }
`;

type Bookmark = Ui['c']['bookmarks'][number];

/** The colourful "Google" word on the New Tab page (plain text, our colours). */
const GOOGLE_COLORS = ['#4285f4', '#ea4335', '#fbbc05', '#4285f4', '#34a853', '#ea4335'];

export function Browser({ ui }: { ui: Ui }) {
  const { c, pc, typed } = ui;
  const page = pc.page;
  const bt = c.browserText;
  const failed = typed.failed; // a typed address (or dead bookmark) that "can't be reached"
  const editing = ui.editing === 'url';

  const go = (b: Bookmark) => {
    ui.edit(null);
    if (b.go === 'dead') { ui.setTyped({ failed: b.url ?? b.label, url: b.url ?? '' }); return; }
    ui.setTyped({ failed: '', url: '' });
    if (b.go === 'bait') ui.act({ type: 'bait' });
    else ui.act({ type: 'page', page: b.go });
  };
  const home = () => { ui.edit(null); ui.setTyped({ failed: '', url: '' }); if (page !== 'blank') ui.act({ type: 'page', page: 'blank' }); };
  const startTyping = () => { ui.setTyped({ url: failed }); ui.edit('url'); };
  const closeWindow = () => { ui.edit(null); ui.setTyped({ failed: '', url: '' }); ui.act({ type: 'loc', loc: 'desktop' }); };

  const pageIcon: FaviconKind = page === 'join' || page === 'baitJoin' ? 'zoom' : page === 'weather' ? 'weather' : page === 'recipes' ? 'recipes' : 'page';
  const tabTitle = failed ? hostOf(failed) || failed
    : page === 'join' ? `${c.text.joinTitle} - ${c.appName}`
    : page === 'baitJoin' ? `${c.text.baitTitle} - ${c.appName}`
    : page === 'blank' ? bt.newTab : c.pages[page].title;
  const favicon = failed ? <Favicon kind="page" /> : page === 'blank' ? <ChromeLogo size={16} /> : <Favicon kind={pageIcon} />;
  const addr = failed || c.address[page];
  const [host, ...rest] = addr.split('/');

  const tabs = (
    <div className="b-tabs">
      <div className="b-tab">
        {favicon}<span className="t">{tabTitle}</span>
        <button onClick={closeWindow} aria-label={c.text.close}><IClose size={14} /></button>
      </div>
      <button className="b-newtab" onClick={() => ui.toast(bt.tabNope)} aria-label={bt.newTab}><IPlus size={16} /></button>
    </div>
  );

  return (
    <WinWindow max className="chrome" titleBar={tabs} onClose={closeWindow} onMin={closeWindow} closeLabel={c.text.close}>
      <div className="b-bar">
        <button className="b-nav" onClick={() => (failed ? ui.setTyped({ failed: '', url: '' }) : home())} aria-label="Back"><IBack size={18} /></button>
        <button className="b-nav" disabled aria-label="Forward"><IForward size={18} /></button>
        <button className="b-nav" aria-label={bt.reload}><IRefresh size={18} /></button>
        <button className={`b-url${editing ? ' on' : ''}`} onClick={startTyping} aria-label={bt.search}>
          <span className="ic">{editing || !addr ? <ISearch size={15} /> : failed ? <Favicon kind="page" size={15} /> : <ILock size={15} />}</span>
          <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {editing
              ? <>{typed.url ? <span className="host">{typed.url}</span> : null}<span className="b-caret" />{!typed.url && <span className="ph"> {bt.search}</span>}</>
              : !addr ? <span className="ph">{bt.search}</span>
              : <><span className="host">{host}</span><span className="path">{rest.length ? `/${rest.join('/')}` : ''}</span></>}
          </span>
          <span role="presentation" onClick={(e) => { e.stopPropagation(); ui.toast(bt.starNope); }}><IStar size={16} color="#5f6368" /></span>
        </button>
        <span className="b-me" aria-hidden>{bt.profile}</span>
        <button className="b-nav" onClick={() => ui.toast(bt.menuNope)} aria-label="Menu"><IDotsV size={18} /></button>
      </div>
      <div className="b-bms">
        {c.bookmarks.map((b) => (
          <button key={b.label} onClick={() => go(b)}
            className={g(ui, `bm-${b.go}`, `b-bm${(b.go === 'dead' ? failed && failed === b.url : !failed && page === (b.go === 'bait' ? 'baitJoin' : b.go)) ? ' on' : ''}`)}>
            <Favicon kind={b.icon} />{b.label}
          </button>
        ))}
      </div>
      <div className="b-page">
        {failed ? <NoSite ui={ui} host={hostOf(failed) || failed} /> : (
          <>
            {page === 'blank' && (
              <div className="nt">
                <div className="nt-word" aria-label={bt.googleWord}>
                  {[...bt.googleWord].map((ch, i) => <span key={i} style={{ color: GOOGLE_COLORS[i % GOOGLE_COLORS.length] }}>{ch}</span>)}
                </div>
                <button className="nt-search" onClick={startTyping}><ISearch size={18} /> {bt.search}</button>
                <div className="nt-tiles">
                  {c.bookmarks.map((b) => (
                    <button key={b.label} className={g(ui, `bm-${b.go}`, 'nt-tile')} onClick={() => go(b)}>
                      <span className="ic"><Favicon kind={b.icon} size={26} /></span><span>{b.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {page === 'weather' && <Weather ui={ui} />}
            {page === 'recipes' && <Recipes ui={ui} />}
            {page === 'join' && <JoinPage ui={ui} />}
            {page === 'baitJoin' && <JoinPage ui={ui} bait />}
          </>
        )}
      </div>
    </WinWindow>
  );
}

/** Chrome's "This site can't be reached" page (with our own blocky dinosaur). */
function NoSite({ ui, host }: { ui: Ui; host: string }) {
  const n = ui.c.browserText.noSite;
  return (
    <div className="ns">
      <Dino size={72} />
      <h1>{n.title}</h1>
      <div>{n.typo(host)}</div>
      <div style={{ marginTop: 14 }}>{n.tryLabel}</div>
      <ul>{n.tries.map((x) => <li key={x}>{x}</li>)}</ul>
      <div className="code">{n.code}</div>
      <button className="reload" onClick={() => ui.toast(n.title)}>{ui.c.browserText.reload}</button>
    </div>
  );
}

function Weather({ ui }: { ui: Ui }) {
  const w = ui.c.pages.weather;
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#3d8fe0, #8cc8ff)', color: '#fff', padding: '40px 80px' }}>
      <div style={{ fontSize: 15, opacity: 0.9 }}>{w.place}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginTop: 8 }}>
        <span style={{ fontSize: 96, lineHeight: 1 }}>☀️</span>
        <span style={{ fontSize: 96, fontWeight: 300, lineHeight: 1 }}>21°</span>
      </div>
      <div style={{ fontSize: 22, marginTop: 14 }}>{w.body}</div>
      <div style={{ display: 'flex', gap: 12, marginTop: 36 }}>
        {w.hourly.map((h) => <div key={h} style={{ padding: '14px 18px', borderRadius: 12, background: 'rgba(255,255,255,0.2)', fontSize: 15 }}>{h}</div>)}
      </div>
    </div>
  );
}

function Recipes({ ui }: { ui: Ui }) {
  const r = ui.c.pages.recipes;
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#fffaf2', display: 'flex', gap: 40, padding: '40px 90px' }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 36, fontWeight: 800, fontFamily: 'Georgia, serif', color: '#5a3a1a' }}>{r.title}</div>
        <div style={{ color: '#9a7b5b', margin: '6px 0 18px' }}>{r.by}</div>
        <svg viewBox="0 0 200 90" width="520" height="234" aria-hidden style={{ display: 'block', borderRadius: 12, background: '#f3dfbf' }}>
          <ellipse cx="100" cy="66" rx="64" ry="14" fill="#7a4c2c" />
          <rect x="44" y="34" width="112" height="34" rx="10" fill="#c0392b" />
          <rect x="36" y="30" width="128" height="8" rx="4" fill="#962d22" />
          <path d="M80 22 q4 -8 0 -16 M100 22 q4 -8 0 -16 M120 22 q4 -8 0 -16" stroke="#fff" strokeWidth="3" fill="none" opacity="0.8" />
        </svg>
        <div style={{ fontSize: 20, marginTop: 18, color: '#3a2a1a' }}>{r.body}</div>
      </div>
      <div style={{ width: 260, borderLeft: '1px solid #ead9c0', paddingLeft: 24, color: '#5a3a1a' }}>
        {r.side.map((x) => <div key={x} style={{ padding: '10px 0', borderBottom: '1px solid #f0e2cc', fontSize: 15 }}>🍽️ {x}</div>)}
      </div>
    </div>
  );
}

/**
 * The Zoom website's "Join Meeting" page. No passcode, nothing to type.
 * `bait` = the Youth Group page: the same page with its own name and ID;
 * its Join leads to the empty meeting.
 */
function JoinPage({ ui, bait }: { ui: Ui; bait?: boolean }) {
  const { c } = ui;
  const j = c.join;
  const t = c.text;
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#f3f4f7' }}>
      <div className="vw-nav">
        <span className="brand"><ZoomMark size={30} /> {c.appName.toLowerCase()}</span>
        {j.nav.map((n) => <span key={n}>{n}</span>)}
        <span className="r">{j.navRight.map((n) => <span key={n}>{n}</span>)}</span>
      </div>
      <div style={{ position: 'relative' }}>
        <div className="vw-card">
          <div className="vw-prev">
            <IVideoOff size={40} />
            <span style={{ fontSize: 15 }}>{j.previewOff}</span>
            <div className="ctl"><span><IMicOff size={20} /></span><span><IVideoOff size={20} /></span></div>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 26, fontWeight: 700, color: '#232333' }}>{j.heading}</div>
            <div style={{ fontSize: 16, color: '#444', marginTop: 4 }}>⛪ {bait ? `${t.baitTitle} · ${t.baitJoinSub}` : `${t.joinTitle} · ${t.joinSub}`}</div>
            <div className="vw-field"><label>{j.idLabel}</label><div>{bait ? t.baitMeetingId : j.meetingId}</div></div>
            <div className="vw-field"><label>{j.nameLabel}</label><div>{j.yourName}</div></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 13, color: '#444' }}>
              <span style={{ width: 16, height: 16, borderRadius: 3, background: '#0e72ed', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 11 }}>✓</span>{j.remember}
            </div>
            <button className={g(ui, 'join', 'vw-join')} onClick={() => ui.act({ type: 'join' })} data-focus="">
              {c.text.joinButton}
            </button>
            <div style={{ fontSize: 12, color: '#777', marginTop: 10 }}>{j.previewNote} {j.terms}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
