// The meeting's private menus and dialogs (open on this phone only, so
// teammates don't close each other's menus): Host Tools, the Participants
// panel's "More" menu, one participant's menu (Mute / Stop Video), the
// little arrows next to Mute and Stop Video, More, Settings and the Leave check.
// Which menu holds which setting is set in content.ts (settingsMenu).
// Positions are in laptop-screen pixels inside the meeting window.
import { useState } from 'react';
import type { MenuId, SettingKey } from '../content';
import { isLoud } from '../logic/pc';
import { CameraPicture } from './art';
import { IChevDown, IClose, IMic, IVideo, IVideoOff } from './icons';
import { Bars, Dialog, Menu, MenuItem, type Ui } from './parts';

const SETTINGS: SettingKey[] = ['muteOnEntry', 'canStartVideo'];

/** The host settings that live in one menu, as tick rows. Tapping SETS the opposite of what it shows. */
function SettingRows({ ui, menu }: { ui: Ui; menu: MenuId }) {
  const { c, pc } = ui;
  return (
    <>
      {SETTINGS.filter((k) => c.settingsMenu[k] === menu).map((k) => (
        <MenuItem key={k} label={c.text.settingLabel[k]} checked={pc[k]} glow={ui.glow(`set-${k}`)}
          onClick={() => ui.act({ type: 'setting', key: k, on: !pc[k] })} />
      ))}
    </>
  );
}

const BAR_UP = 72; // menus open just above the control bar

export function HostMenus({ ui }: { ui: Ui }) {
  const { c, sheet } = ui;
  const t = c.text;
  const m = c.meetingText;
  if (!sheet) return null;

  if (sheet.k === 'hostTools') {
    return (
      <Menu ui={ui} dark style={{ left: 310, bottom: BAR_UP, width: 340 }}>
        <div className="w-mh">{t.hostTools}</div>
        <SettingRows ui={ui} menu="hostTools" />
        {t.jokeSettings.map((j) => <MenuItem key={j} label={j} checked={false} onClick={() => ui.toast(t.jokeNope)} />)}
      </Menu>
    );
  }

  if (sheet.k === 'pMenu') {
    return (
      <Menu ui={ui} dark style={{ right: 8, bottom: BAR_UP + 56, width: 330 }}>
        <SettingRows ui={ui} menu="participants" />
        {m.participantsJokes.map((j) => <MenuItem key={j} label={j} checked={false} onClick={() => ui.toast(t.jokeNope)} />)}
      </Menu>
    );
  }

  if (sheet.k === 'audio' || sheet.k === 'video') {
    const audio = sheet.k === 'audio';
    return (
      <Menu ui={ui} dark style={{ left: audio ? 8 : 128, bottom: BAR_UP, width: 320 }}>
        {audio ? (<>
          <div className="w-mh">{m.audioMenu}</div>
          {m.mics.map((x, i) => <MenuItem key={x} label={x} checked={i === 0} onClick={() => ui.open(null)} />)}
          <div className="w-mh">{m.speakerMenu}</div>
          {m.speakers.map((x, i) => <MenuItem key={x} label={x} checked={i === 0} onClick={() => ui.open(null)} />)}
          <div className="w-sep" />
          <MenuItem label={m.testAudio} onClick={() => ui.open({ k: 'settings', tab: 2 })} />
          <MenuItem label={m.audioSettings} onClick={() => ui.open({ k: 'settings', tab: 2 })} />
        </>) : (<>
          <div className="w-mh">{m.cameraMenu}</div>
          {m.cameras.map((x, i) => <MenuItem key={x} label={x} checked={i === 0} onClick={() => ui.open(null)} />)}
          <div className="w-sep" />
          <MenuItem label={m.background} onClick={() => ui.toast(m.backgroundNope)} />
          <MenuItem label={m.videoSettings} onClick={() => ui.open({ k: 'settings', tab: 1 })} />
        </>)}
      </Menu>
    );
  }

  if (sheet.k === 'more') {
    return (
      <Menu ui={ui} dark style={{ left: 820, bottom: BAR_UP, width: 260 }}>
        {m.moreItems.map((x, i) => <MenuItem key={x} label={x} onClick={() => (i === 0 ? ui.open({ k: 'settings', tab: 0 }) : ui.toast(m.moreNope))} />)}
      </Menu>
    );
  }

  if (sheet.k === 'settings') return <SettingsDialog ui={ui} tab={sheet.tab} />;

  if (sheet.k === 'leave') {
    return (
      <Dialog ui={ui} width={420}>
        <div style={{ padding: '22px 24px 8px', fontSize: 18, fontWeight: 600 }}>{m.leaveTitle}</div>
        <div style={{ padding: '0 24px 20px', fontSize: 14, color: '#444' }}>{t.leaveConfirm}</div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '14px 20px', background: '#f5f5f7' }}>
          <button className="w-btn" onClick={() => ui.open(null)}>{m.cancel}</button>
          <button className="w-btn red" onClick={() => { ui.open(null); ui.act({ type: 'leave' }); }}>{m.leaveMeeting}</button>
        </div>
      </Dialog>
    );
  }
  return null;
}

/** One participant's menu, next to their tile. Big rows: Mute and Stop Video. */
export function PersonMenu({ ui, anchor }: { ui: Ui; anchor: { x: number; y: number; w: number } }) {
  const { c, pc, sheet } = ui;
  if (sheet?.k !== 'person') return null;
  const p = pc.people[sheet.id];
  if (!p || p.st !== 'in') return null;
  const t = c.text;
  const m = c.meetingText;
  const width = 270;
  const left = Math.max(8, Math.min(1280 - width - 8, anchor.x + anchor.w - width - 8));
  const top = Math.max(8, Math.min(640 - 260, anchor.y + 8));
  const status = `${p.mic ? `🔊 ${p.troll ? t.trollCaption : c.noiseLabel[p.noise]}` : `🔇 ${t.muted}`} · ${p.cam ? `📹 ${p.troll ? t.trollScene : c.sceneLabel[p.scene]}` : `${t.videoStopped}`}`;
  return (
    <Menu ui={ui} dark style={{ left, top, width }}>
      <div style={{ padding: '8px 12px 2px', fontWeight: 700, fontSize: 14 }}>{p.name}{isLoud(p) ? '' : ' ✓'}</div>
      <div style={{ padding: '0 12px 6px', fontSize: 12, color: '#aaa' }}>{status}</div>
      <div className="w-sep" />
      <MenuItem label={p.mic ? m.mute : t.muted} icon={<IMic size={16} />} onClick={() => { if (p.mic) ui.act({ type: 'pMute', id: p.id }); }} />
      <MenuItem label={p.cam ? m.stopVideo : t.videoStopped} icon={p.cam ? <IVideo size={16} /> : <IVideoOff size={16} />} onClick={() => { if (p.cam) ui.act({ type: 'pStop', id: p.id }); }} />
      <div className="w-sep" />
      <MenuItem label={m.pin} onClick={() => ui.toast(m.moreNope)} />
      <MenuItem label={m.rename} onClick={() => ui.toast(m.renameNope)} />
    </Menu>
  );
}

/** A dropdown that opens a short list (only for show; the choice is private). */
function Select({ options }: { options: string[] }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(0);
  return (
    <div style={{ position: 'relative', width: 360 }}>
      <button onClick={() => setOpen(!open)} style={{ width: '100%', height: 32, padding: '0 10px', border: '1px solid #c8c8c8', borderRadius: 4, background: '#fff', justifyContent: 'space-between', display: 'flex' }}>
        <span>{options[pick]}</span><IChevDown size={14} />
      </button>
      {open && (
        <div className="w-menu" style={{ left: 0, top: 34, width: 360, minWidth: 0 }}>
          {options.map((o, i) => <MenuItem key={o} label={o} checked={i === pick} onClick={() => { setPick(i); setOpen(false); }} />)}
        </div>
      )}
    </div>
  );
}

/** The meeting app's Settings dialog (General / Video / Audio …). For show,
 *  but the level meters and preview follow our real mic and camera. */
function SettingsDialog({ ui, tab }: { ui: Ui; tab: number }) {
  const { c, pc } = ui;
  const m = c.meetingText;
  const row = { display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 } as const;
  const label = { width: 110, color: '#444', flex: 'none' } as const;
  const check = (text: string, on = true) => (
    <div key={text} style={{ ...row, gap: 10 }}><span style={{ width: 16, height: 16, borderRadius: 3, background: on ? '#0e72ed' : '#fff', border: '1px solid #8a8a8a', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 11 }}>{on ? '✓' : ''}</span>{text}</div>
  );
  const level = (on: boolean) => (
    <span style={{ display: 'flex', gap: 3 }}>{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ width: 10, height: 10, borderRadius: 2, background: on && i < 6 + ((ui.now / 200 + i) % 5) ? '#22a55b' : '#d9d9de', display: 'block' }} />)}</span>
  );
  return (
    <Dialog ui={ui} width={820}>
      <div style={{ height: 40, display: 'flex', alignItems: 'center', padding: '0 0 0 16px', borderBottom: '1px solid #e6e6e6', fontSize: 13 }}>
        <span style={{ flex: 1 }}>{m.settingsTitle}</span>
        <button className="w-ctl x" onClick={() => ui.open(null)} aria-label={c.text.close} style={{ height: 40 }}><IClose size={16} /></button>
      </div>
      <div style={{ display: 'flex', height: 480 }}>
        <div style={{ width: 210, flex: 'none', padding: 8, borderRight: '1px solid #eee', background: '#fafafa' }}>
          {m.settingsTabs.map((name, i) => (
            <button key={name} onClick={() => ui.open({ k: 'settings', tab: i })} style={{ width: '100%', height: 36, padding: '0 12px', borderRadius: 6, background: i === tab ? '#e3ecfa' : undefined, color: i === tab ? '#0e5bbf' : '#333', fontWeight: i === tab ? 600 : 400 }}>{name}</button>
          ))}
        </div>
        <div style={{ flex: 1, padding: '20px 26px', overflow: 'hidden', fontSize: 14 }}>
          {tab === 0 && m.generalLines.map((x, i) => check(x, i > 0))}
          {tab === 1 && (<>
            <div style={{ width: 400, height: 225, borderRadius: 8, overflow: 'hidden', background: '#232333', marginBottom: 16, display: 'grid', placeItems: 'center', color: '#ccc' }}>
              {pc.cam ? <CameraPicture src={c.cameraPhoto} alt={c.text.camAlt} /> : <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><IVideoOff size={22} /> {c.join.previewOff}</span>}
            </div>
            <div style={row}><span style={label}>{m.camera}</span><Select options={m.cameras} /></div>
            {check(m.hd)}{check(m.mirror)}{check(m.touchUp, false)}
          </>)}
          {tab === 2 && (<>
            <div style={row}><span style={label}>{m.speaker}</span><button className="w-btn" onClick={() => ui.toast(m.testNope)}>{m.testSpeaker}</button><Select options={m.speakers} /></div>
            <div style={row}><span style={label}>{m.outputLevel}</span>{level(false)}</div>
            <div style={{ ...row, marginBottom: 26 }}><span style={label}>{m.volume}</span><span style={{ width: 300, height: 4, background: '#0e72ed', borderRadius: 2, position: 'relative' }}><i style={{ position: 'absolute', left: 210, top: -6, width: 16, height: 16, borderRadius: '50%', background: '#fff', border: '2px solid #0e72ed' }} /></span></div>
            <div style={row}><span style={label}>{m.microphone}</span><button className="w-btn" onClick={() => ui.toast(m.testNope)}>{m.testMic}</button><Select options={m.mics} /></div>
            <div style={row}><span style={label}>{m.inputLevel}</span>{level(pc.mic)}{pc.mic && <Bars n={4} color="#22a55b" />}</div>
            {check(m.autoAdjust)}
          </>)}
          {tab > 2 && <div style={{ color: '#666' }}>{m.moreNope}</div>}
        </div>
      </div>
    </Dialog>
  );
}
