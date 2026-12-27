// The Zoom meeting app: a dark window with the gallery (our big tile, then
// participant tiles, noisy ones first; the troll's tile grows), the
// Participants panel on the right, and the control bar at the bottom
// (Mute, Stop Video, Host Tools, Participants, Chat, Share, Record,
// Reactions, More, Leave). The Youth Group bait meeting uses the same window.
// Menus and dialogs (HostMenus.tsx) are private to this phone.
import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import type { Person } from '../logic/types';
import { isLoud, present } from '../logic/pc';
import { TrollVideo } from '../troll/Teapot';
import { CameraPicture, Scene } from './art';
import { HostMenus, PersonMenu } from './HostMenus';
import { IChat, IChevUp, IClose, IGrid, IMic, IMicOff, IPeople, IPopOut, IRecord, ISearch, IShare, IShield, ISmile, IVideo, IVideoOff, IDots, ZoomMark } from './icons';
import { Bars, WinWindow, g, type Ui } from './parts';

export const meetingCss = `
.m-body { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #121214; color: #f1f1f1; position: relative; }
.m-top { flex: none; height: 36px; display: flex; align-items: center; gap: 10px; padding: 0 12px; font-size: 13px; color: #ddd; }
.m-top .pill { height: 28px; padding: 0 10px !important; border-radius: 6px !important; gap: 6px !important; background: #2a2a30 !important; font-size: 12px; }
.m-mid { flex: 1; min-height: 0; display: flex; }
.m-grid { flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(3, 1fr); grid-auto-flow: row dense; gap: 6px; padding: 4px 8px 8px; }
.m-tile { position: relative; border-radius: 8px; background: #26262b; min-width: 0; min-height: 0; transition: all 0.4s; }
.m-tile .vid { position: absolute; inset: 0; border-radius: 8px; overflow: hidden; }
.m-tile .who { position: absolute; inset: 0; display: grid; place-items: center; font-size: 20px; font-weight: 600; color: #e8e8ee; text-align: center; padding: 0 10px; }
.m-tile.talk { box-shadow: 0 0 0 3px #3ddc84; }
.m-tile.loud { box-shadow: 0 0 0 3px #f5c542; }
.m-tag { position: absolute; left: 6px; bottom: 6px; max-width: calc(100% - 12px); display: flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 4px; background: rgba(0,0,0,0.6); color: #fff; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.m-noise { position: absolute; left: 6px; top: 6px; display: flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 4px; background: rgba(229,72,77,0.92); color: #fff; font-size: 16px; font-weight: 700; }
.m-panel { width: 330px; flex: none; display: flex; flex-direction: column; background: #1f1f23; border-left: 1px solid #2f2f35; }
.m-panel-head { height: 44px; flex: none; display: flex; align-items: center; gap: 4px; padding: 0 6px 0 14px; font-weight: 600; font-size: 14px; border-bottom: 1px solid #2f2f35; }
.m-panel-head button { width: 32px; height: 32px; justify-content: center; border-radius: 4px !important; color: #bbb; }
.m-search { margin: 8px 12px; height: 32px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 10px; border-radius: 6px; background: #2b2b31; color: #8d8d96; font-size: 13px; }
.m-list { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.m-row { height: 46px; display: flex; align-items: center; gap: 8px; padding: 0 10px 0 14px; font-size: 13px; }
.m-row.hot { background: rgba(245,197,66,0.12); }
.m-row .av { width: 30px; height: 30px; flex: none; border-radius: 6px; display: grid; place-items: center; font-weight: 700; font-size: 12px; color: #fff; }
.m-row .nm { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.m-row .b { height: 32px; padding: 0 10px !important; border-radius: 6px !important; background: #3a3a42 !important; font-size: 12px; font-weight: 600 !important; white-space: nowrap; }
.m-row .b:active { background: #4a4a54 !important; }
.m-panel-foot { height: 52px; flex: none; display: flex; align-items: center; gap: 6px; padding: 0 10px; border-top: 1px solid #2f2f35; }
.m-panel-foot button { height: 34px; flex: 1; justify-content: center; border-radius: 6px !important; background: #2f2f36 !important; font-size: 13px; font-weight: 600 !important; }
.m-bar { flex: none; height: 68px; display: flex; align-items: center; padding: 0 8px; background: #1a1a1d; border-top: 1px solid #26262b; position: relative; }
.m-bar .mid { position: absolute; left: 50%; top: 4px; transform: translateX(-50%); display: flex; gap: 2px; }
.m-btn { width: 88px; height: 60px; white-space: nowrap; flex-direction: column; justify-content: center; gap: 4px !important; border-radius: 8px !important; color: #e8e8ee; font-size: 12px; text-align: center !important; position: relative; }
.m-btn:hover, .m-btn:active, .m-btn.on { background: #2a2a30 !important; }
.m-caret { width: 32px; height: 60px; justify-content: center; border-radius: 8px !important; color: #aaa; }
.m-caret:hover, .m-caret:active { background: #2a2a30 !important; }
.m-badge { position: absolute; top: 4px; left: 50px; min-width: 18px; height: 16px; padding: 0 4px; border-radius: 8px; background: #555; color: #fff; font-size: 11px; display: grid; place-items: center; }
.m-share { width: 30px; height: 24px; border-radius: 6px; background: #22a55b; display: grid; place-items: center; color: #fff; }
.m-leave { margin-left: auto; height: 36px; padding: 0 18px !important; border-radius: 8px !important; background: #e5484d !important; color: #fff; font-weight: 700 !important; font-size: 14px; }
.m-leave:active { background: #c93b40 !important; }
.m-tumble { position: absolute; left: -90px; bottom: 6px; animation: m-roll 11s linear infinite; pointer-events: none; }
.m-tumble svg { animation: m-hop 0.9s ease-in-out infinite alternate; }
.m-cricket { position: absolute; right: 22px; bottom: 14px; display: flex; align-items: center; gap: 8px; color: #9a9aa4; font-size: 15px; pointer-events: none; }
.m-cricket span:first-child { font-size: 30px; display: inline-block; animation: m-chirp 2.6s ease-in-out infinite; }
@keyframes m-roll { from { transform: translateX(0) rotate(0deg); } to { transform: translateX(1480px) rotate(1440deg); } }
@keyframes m-hop { from { transform: translateY(0); } to { transform: translateY(-14px); } }
@keyframes m-chirp { 0%, 80%, 100% { transform: none; } 85% { transform: translateY(-3px) rotate(-8deg); } 90% { transform: translateY(0) rotate(8deg); } 95% { transform: translateY(-3px); } }
`;

const OTHER_CELLS = 8; // 4×3 grid; our own tile takes 2×2

/** Who is shown first: the loud troll, then other loud people, then by arrival. */
export function sortPeople(list: Person[]): Person[] {
  const rank = (p: Person) => (p.troll && isLoud(p) ? 0 : isLoud(p) ? 1 : 2);
  return [...list].sort((a, b) => rank(a) - rank(b) || a.order - b.order);
}

/** How big the troll's tile is, as [columns, rows], growing while they blast. */
function trollSpan(p: Person, now: number, growMs: number): [number, number] {
  if (!isLoud(p)) return [1, 1];
  const f = (now - p.at) / Math.max(1, growMs);
  return f < 0.4 ? [1, 1] : f < 0.8 ? [2, 1] : [2, 2];
}

/** Two letters for a participant's avatar. */
const initials = (name: string) => name.replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const AVATAR_COLORS = ['#7b61ff', '#e5484d', '#0e9f6e', '#f06418', '#0e72ed', '#d6409f', '#8e6c00'];

/** The control bar. In the bait meeting most buttons just say "nobody's here". */
function ControlBar({ ui, bait, count }: { ui: Ui; bait?: boolean; count: number }) {
  const { c, pc } = ui;
  const m = c.meetingText;
  const nope = () => ui.toast(c.text.baitEmpty);
  const btn = (id: string, label: string, icon: ReactNode, tap: () => void, extra?: ReactNode, on?: boolean) => (
    <button key={id} className={g(ui, id, `m-btn${on ? ' on' : ''}`)} onClick={tap} aria-label={label} data-focus={id === 'mic' && !bait ? '' : undefined}>
      {icon}<span>{label}</span>{extra}
    </button>
  );
  const leaving = pc.baitLeaveAt >= 0;
  return (
    <div className="m-bar">
      {btn('mic', pc.mic && !bait ? m.mute : m.unmute, pc.mic && !bait ? <IMic size={24} /> : <IMicOff size={24} />, bait ? nope : () => ui.act({ type: 'mic', on: !pc.mic }))}
      <button className="m-caret" onClick={bait ? nope : () => ui.open({ k: 'audio' })} aria-label={m.audioSettings}><IChevUp size={14} /></button>
      {btn('cam', pc.cam && !bait ? m.stopVideo : m.startVideo, pc.cam && !bait ? <IVideo size={24} /> : <IVideoOff size={24} />, bait ? nope : () => ui.act({ type: 'cam', on: !pc.cam }))}
      <button className="m-caret" onClick={bait ? nope : () => ui.open({ k: 'video' })} aria-label={m.videoSettings}><IChevUp size={14} /></button>
      <div className="mid">
        {btn('hostTools', c.text.hostTools, <IShield size={24} />, bait ? nope : () => ui.open({ k: 'hostTools' }), undefined, ui.sheet?.k === 'hostTools')}
        {btn('people', c.text.participantsTitle, <IPeople size={24} />, bait ? nope : () => ui.setPanel(!ui.panel), <span className="m-badge">{count}</span>, ui.panel)}
        {btn('chat', m.chat, <IChat size={24} />, bait ? nope : () => ui.toast(m.chatNope))}
        {btn('share', m.share, <span className="m-share"><IShare size={16} /></span>, bait ? nope : () => ui.toast(m.shareNope))}
        {btn('record', m.record, <IRecord size={24} />, bait ? nope : () => ui.toast(m.recordNope))}
        {btn('react', m.reactions, <ISmile size={24} />, bait ? nope : () => ui.toast(m.reactNope))}
        {btn('more', m.more, <IDots size={24} />, bait ? nope : () => ui.open({ k: 'more' }), undefined, ui.sheet?.k === 'more')}
      </div>
      {bait ? (
        <button className={g(ui, 'leaveBait', 'm-leave')} disabled={leaving} onClick={() => ui.act({ type: 'leaveBait' })} data-focus="">{leaving ? c.text.leaving : m.leave}</button>
      ) : (
        <button className={g(ui, 'leave', 'm-leave')} onClick={() => ui.open({ k: 'leave' })}>{m.leave}</button>
      )}
    </div>
  );
}

/** The small strip at the top of the meeting window. */
function TopStrip({ ui, title }: { ui: Ui; title: string }) {
  const m = ui.c.meetingText;
  return (
    <div className="m-top">
      <button className="pill" aria-label={m.meetingInfo}><span style={{ color: '#3ddc84' }}><IShield size={16} /></span>{title}</button>
      <span style={{ marginLeft: 'auto' }} />
      <button className="pill"><IGrid size={14} /> {m.view}: {m.gallery}</button>
    </div>
  );
}

/** Our own tile: the camera (photo or drawn church), or our name in the dark. */
function MyTile({ ui, loud }: { ui: Ui; loud?: boolean }) {
  const { c, pc } = ui;
  const t = c.text;
  return (
    <div className={`m-tile${pc.mic ? ' talk' : ''}`} style={{ gridColumn: 'span 2', gridRow: 'span 2' }}>
      <div className="vid">{pc.cam ? <CameraPicture src={c.cameraPhoto} alt={t.camAlt} /> : <div className="who" style={{ fontSize: 30 }}>{c.join.yourName}</div>}</div>
      <div className="m-tag">{pc.mic ? <><IMic size={14} /><Bars n={4} color="#3ddc84" /></> : <IMicOff size={14} />} {t.me}</div>
      {loud && <div className="av-shake m-noise" style={{ left: 'auto', right: 6 }}>🔊 {t.soundBlast}</div>}
    </div>
  );
}

export function Meeting({ ui }: { ui: Ui }) {
  const { c, pc, now } = ui;
  const t = c.text;
  const here = sortPeople(present(pc));
  const anyLoud = here.some((p) => p.mic);

  // Fill the grid; the last cell becomes "+N more" if people don't fit.
  const tiles: { p: Person; span: [number, number] }[] = [];
  let used = 0;
  for (const [i, p] of here.entries()) {
    const span = p.troll ? trollSpan(p, now, c.troll.growMs) : [1, 1] as [number, number];
    const cost = span[0] * span[1];
    const leftAfter = here.length - i - 1;
    if (used + cost > OTHER_CELLS - (leftAfter > 0 ? 1 : 0)) break;
    tiles.push({ p, span });
    used += cost;
  }
  const hidden = here.length - tiles.length;

  // Where a tapped tile is, so its menu opens next to it (in screen pixels).
  const bodyRef = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState({ x: 0, y: 0, w: 0 });
  const openPerson = (p: Person, e: MouseEvent<HTMLElement>) => {
    const b = bodyRef.current;
    if (b) {
      const br = b.getBoundingClientRect(), r = e.currentTarget.getBoundingClientRect();
      const k = br.width / Math.max(1, b.offsetWidth); // the screen's zoom
      setAnchor({ x: (r.left - br.left) / k, y: (r.top - br.top) / k, w: r.width / k });
    }
    ui.open({ k: 'person', id: p.id });
  };

  return (
    <WinWindow max dark title={c.meetingText.window} icon={<ZoomMark size={16} />} onMin={() => {}} onClose={() => ui.open({ k: 'leave' })} closeLabel={t.leave}>
      <div className="m-body" ref={bodyRef}>
        <TopStrip ui={ui} title={t.joinTitle} />
        <div className="m-mid">
          <div className="m-grid">
            <MyTile ui={ui} loud={anyLoud} />
            {tiles.map(({ p, span }) => <Tile key={p.id} ui={ui} p={p} span={span} onOpen={openPerson} />)}
            {hidden > 0 && (
              <button className="m-tile" onClick={() => ui.setPanel(true)} style={{ justifyContent: 'center', flexDirection: 'column', fontSize: 18, color: '#ddd' }}>
                <IPeople size={30} /> {t.moreTiles(hidden)}
              </button>
            )}
            {here.length === 0 && <div style={{ gridColumn: '3 / span 2', gridRow: '1 / span 2', display: 'grid', placeItems: 'center', color: '#999', fontSize: 16 }}>{t.nobodyYet}</div>}
          </div>
          {ui.panel && <Panel ui={ui} here={here} />}
        </div>
        <ControlBar ui={ui} count={here.length + 1} />
        <PersonMenu ui={ui} anchor={anchor} />
        <HostMenus ui={ui} />
      </div>
    </WinWindow>
  );
}

function Tile({ ui, p, span, onOpen }: { ui: Ui; p: Person; span: [number, number]; onOpen: (p: Person, e: MouseEvent<HTMLElement>) => void }) {
  const { c } = ui;
  const loud = isLoud(p);
  return (
    <div role="button" tabIndex={0} onClick={(e) => onOpen(p, e)} aria-label={`${p.name}: ${p.mic ? 'making noise' : 'muted'}, camera ${p.cam ? 'on' : 'off'}`}
      className={`m-tile${p.mic ? ' loud' : ''}${ui.glow(`p-${p.id}`) ? ' av-glow' : ''}${p.troll && p.mic ? ' av-shake' : ''}`}
      style={{ gridColumn: `span ${span[0]}`, gridRow: `span ${span[1]}` }}>
      <div className="vid">
        {p.cam ? (p.troll ? <TrollVideo c={c} /> : <Scene kind={p.scene} />) : <div className="who">{p.name}</div>}
      </div>
      {p.mic && (
        <div className="m-noise"><span className="av-wobble" aria-hidden>🔊</span>{p.troll ? '🎺' : c.noiseIcon[p.noise]}<Bars n={3} /></div>
      )}
      <div className="m-tag">{p.mic ? <IMic size={14} /> : <IMicOff size={14} />} {p.name}{p.troll === 2 && !loud ? ` ${c.text.defeated}` : ''}</div>
    </div>
  );
}

/** The Participants panel: everyone, with Mute / Stop Video on each row. */
function Panel({ ui, here }: { ui: Ui; here: Person[] }) {
  const { c, pc } = ui;
  const m = c.meetingText;
  return (
    <div className="m-panel" data-sheet="">
      <div className="m-panel-head">
        <span style={{ flex: 1 }}>{c.text.participantsTitle} ({here.length + 1})</span>
        <button aria-label="Pop out"><IPopOut size={15} /></button>
        <button onClick={() => ui.setPanel(false)} aria-label={c.text.close}><IClose size={16} /></button>
      </div>
      <div className="m-search"><ISearch size={14} /> {m.search}</div>
      <div className="m-list">
        <div className="m-row">
          <span className="av" style={{ background: '#5865f2' }}>AV</span>
          <span className="nm">{c.join.yourName} <span style={{ color: '#999' }}>{m.host}</span></span>
          {pc.mic ? <IMic size={16} /> : <IMicOff size={16} />}{pc.cam ? <IVideo size={16} /> : <IVideoOff size={16} />}
        </div>
        {here.map((p, i) => (
          <div key={p.id} className={`m-row${p.mic || p.cam ? ' hot' : ''}${ui.glow(`p-${p.id}`) ? ' av-glow' : ''}`}>
            <span className="av" style={{ background: AVATAR_COLORS[i % AVATAR_COLORS.length] }}>{initials(p.name)}</span>
            <span className="nm">{p.name}</span>
            {p.mic && <button className="b" onClick={() => ui.act({ type: 'pMute', id: p.id })}>{m.mute}</button>}
            {p.cam && <button className="b" onClick={() => ui.act({ type: 'pStop', id: p.id })}>{m.stopVideo}</button>}
            <span aria-label={p.mic ? 'making noise' : 'muted'} style={{ display: 'flex' }}>{p.mic ? <IMic size={16} color="#3ddc84" /> : <IMicOff size={16} />}</span>
            <span aria-label={p.cam ? 'camera on' : 'camera off'} style={{ display: 'flex' }}>{p.cam ? <IVideo size={16} /> : <IVideoOff size={16} />}</span>
          </div>
        ))}
        {here.length === 0 && <div style={{ padding: 14, color: '#999' }}>{c.text.nobodyYet}</div>}
      </div>
      <div className="m-panel-foot" style={{ position: 'relative' }}>
        <button onClick={() => ui.toast(m.chatNope)}>{m.invite}</button>
        <button onClick={() => ui.toast(m.muteAllNope)}>{m.muteAll}</button>
        <button className={g(ui, 'pMenu')} onClick={() => ui.open(ui.sheet?.k === 'pMenu' ? null : { k: 'pMenu' })} aria-expanded={ui.sheet?.k === 'pMenu'}>{m.more} <IChevUp size={12} /></button>
      </div>
    </div>
  );
}

/**
 * The Youth Group meeting: empty. Just our own tile, "Waiting for others to
 * join…", crickets (sound.ts) and a tumbleweed. Nothing ever happens here,
 * nothing can be ticked, and leaving takes a few seconds.
 */
export function Bait({ ui }: { ui: Ui }) {
  const { c, pc, now } = ui;
  const t = c.text;
  const leaving = pc.baitLeaveAt >= 0;
  const frac = leaving ? Math.min(1, Math.max(0, 1 - (pc.baitLeaveAt - now) / c.baitLeaveMs)) : 0;
  return (
    <WinWindow max dark title={c.meetingText.window} icon={<ZoomMark size={16} />} onMin={() => {}} onClose={() => ui.act({ type: 'leaveBait' })} closeLabel={t.leave} closeGlow={ui.glow('leaveBait')}>
      <div className="m-body">
        <TopStrip ui={ui} title={t.baitTitle} />
        <div className="m-mid" style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 14, position: 'relative', overflow: 'hidden' }}>
          <div className="m-tile" style={{ width: 640, height: 360, flex: 'none' }}>
            <div className="vid"><div className="who" style={{ fontSize: 30 }}>{c.join.yourName}</div></div>
            <div className="m-tag"><IMicOff size={14} /> {t.me}</div>
          </div>
          <div style={{ fontSize: 20, color: '#ddd', fontWeight: 600 }}>{t.baitWaiting}</div>
          <div style={{ fontSize: 15, color: '#8d8d96' }}>{t.baitEmpty}</div>
          {leaving && (
            <div style={{ width: 360, textAlign: 'center' }}>
              <div style={{ fontWeight: 600 }}>{t.leaving}</div>
              <div style={{ height: 8, borderRadius: 4, background: '#333', overflow: 'hidden', marginTop: 6 }}>
                <div style={{ height: '100%', width: `${frac * 100}%`, background: '#e5484d', transition: 'width 0.2s linear' }} />
              </div>
            </div>
          )}
          <div className="m-tumble" aria-hidden><Tumbleweed /></div>
          <div className="m-cricket" aria-label={t.cricketCaption}><span aria-hidden>🦗</span><span>{t.cricketCaption.replace('🦗', '').trim()}</span></div>
        </div>
        <ControlBar ui={ui} bait count={1} />
      </div>
    </WinWindow>
  );
}

/** A little tumbleweed (our own drawing): a ball of scribbly twigs. */
function Tumbleweed() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" style={{ display: 'block' }}>
      <g fill="none" stroke="#a8844f" strokeWidth="2" strokeLinecap="round">
        <circle cx="32" cy="32" r="26" />
        <path d="M10 26 Q32 6 54 28 M8 38 Q30 58 56 36 M18 12 Q40 30 22 54 M44 10 Q24 32 46 54 M6 32 H58 M32 6 V58" />
      </g>
      <g fill="none" stroke="#7d5f33" strokeWidth="1.5" strokeLinecap="round">
        <path d="M14 20 Q34 34 50 18 M14 46 Q30 30 50 46 M26 8 Q20 32 28 56 M38 8 Q46 32 36 56" />
      </g>
    </svg>
  );
}
