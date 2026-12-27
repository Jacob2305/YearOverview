// Do AV: the team shares ONE pretend computer, live, on every phone.
// One synced clock (net.roundElapsedMs): a short intro card ("turn your sound
// up", Ready unlocks sound), then play. Normally no timer (props.untimed):
// the round ends when all six boxes are done (or the host ends it). The computer is one
// shared value per team (sync.ts); the rules are pure (logic/pc.ts).
// Where the computer is (desktop / Chrome / meeting) is shared; open menus,
// lists, folders, Notepad, the Zoom sign-in and anything typed are private
// to each phone (typed text is never synced, saved or sent).
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { RoundNet, RoundProps } from '../types';
import { REQ_IDS, type AvContent, type ReqId } from './content';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { glowReq, present, reqs, stillComing } from './logic/pc';
import { finalResult, hostNote, progressPercent } from './logic/scoring';
import type { Move, PC } from './logic/types';
import { createPcSync, createTaps, type PcSync, type TapMark } from './sync';
import { createSound, type Sound } from './sound';
import { trollFile } from './troll/media';
import { Browser, browserCss } from './screens/Browser';
import { Desktop, Explorer, Notepad, desktopCss } from './screens/Desktop';
import { FileWindow, filesCss } from './screens/Files';
import { Bait, Meeting, meetingCss, sortPeople } from './screens/Meeting';
import { Boxes, NO_TYPING, css, type Field, type OpenedFile, type Sheet, type Typed, type Ui } from './screens/parts';
import { Done, Intro, TimeUp } from './screens/Screens';
import { StartMenu, Taskbar, taskbarCss } from './screens/Taskbar';
import { TypeBox, typeCss } from './screens/TypeBox';
import { RemoteCursor, Viewer } from './screens/Viewer';
import { ZoomSignIn, zoomAppCss } from './screens/ZoomApp';

/** Shared keys for skipping the intro (letters, digits, - and _ only). */
const GO_KEY = 'go';
const readyKeyOf = (id: string) => `ready-${id.replace(/[^A-Za-z0-9_-]/g, '_')}`;

const allCss = css + desktopCss + filesCss + taskbarCss + browserCss + meetingCss + zoomAppCss + typeCss;
// Teammates' mouse pointers get a steady colour from their id.
const CURSOR_COLORS = ['#e5484d', '#0e72ed', '#0e9f6e', '#d6409f', '#f06418', '#7b61ff'];
const cursorColor = (id: string) => CURSOR_COLORS[[...id].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7) % CURSOR_COLORS.length];

/** Extra hooks for the /dev Lab only. */
export interface LabHooks {
  teamSize?: number; // crowd size override (else the team's size)
  onApi?: (api: { act: (m: Move) => boolean; view: () => PC | null }) => void;
}

/** Which controls glow for a box (hint level 2). */
function glowIds(c: AvContent, pc: PC, req: ReqId | null): string[] {
  if (!req) return [];
  if (req === 'joined') {
    if (pc.loc === 'desktop') return ['browser'];
    if (pc.loc === 'bait') return ['leaveBait'];
    return [pc.page === 'join' ? 'join' : 'bm-join'];
  }
  if (req === 'mic' || req === 'cam') return [req];
  if (req === 'muteOnEntry' || req === 'noVideo') {
    const key = req === 'muteOnEntry' ? 'muteOnEntry' : 'canStartVideo';
    return c.settingsMenu[key] === 'hostTools' ? ['hostTools', `set-${key}`] : ['people', 'pMenu', `set-${key}`];
  }
  const loud = sortPeople(present(pc)).find((p) => p.mic || p.cam);
  return loud ? ['people', `p-${loud.id}`] : [];
}

export function Game(props: RoundProps<AvContent> & { lab?: LabHooks }) {
  const { content: c, seed, durationMs, timeLeftMs, paused, muted, onProgress, onFinish, net: givenNet, lab } = props;
  // No timer (the normal game): no countdown, the round ends when AV is done.
  // durationMs/timeLeftMs are then only the core's hidden safety cap.
  const untimed = !!props.untimed;
  const t = c.text;

  // Fixed for this round (a host "+30 s" must not move the intro). Shorter
  // rounds (dev speed-ups) shrink the intro too.
  const [tl] = useState(() => {
    const introMs = Math.round(c.introMs * Math.min(1, durationMs / (c.introMs + c.playMs)));
    return { introMs, playMs: Math.max(1000, durationMs - introMs) };
  });

  // ---- clock: without a RoundNet, a pause-aware clock from the props ----
  const tick = useRef({ base: durationMs - timeLeftMs, at: performance.now(), paused, shown: 0 });
  useEffect(() => {
    tick.current = { ...tick.current, base: durationMs - timeLeftMs, at: performance.now(), paused };
  }, [durationMs, timeLeftMs, paused]);
  const net: RoundNet = useMemo(() => {
    if (givenNet) return givenNet;
    const fake = createFakeNet({ teams: [{ id: 'solo', name: 'Solo', color: '#e8505b', symbol: '●', members: [{ id: 'me', name: 'You', connected: true }] }] });
    fake.setClock(() => {
      const k = tick.current;
      const v = k.paused ? k.base : k.base + Math.min(1500, performance.now() - k.at);
      k.shown = Math.max(k.shown, v);
      return k.shown;
    });
    return fake.netFor('me');
  }, [givenNet]);
  const isReporter = givenNet ? net.isReporter : true;

  // ---- skipping the intro: when every online teammate taps "I'm ready", the first phone
  // to see it writes `go` (round time) and the computer turns on for everyone at once ----
  const [shared, setShared] = useState<Record<string, unknown>>({});
  useEffect(() => net.onShared(net.me.teamId, setShared), [net]);
  const goAt = typeof shared[GO_KEY] === 'number' ? (shared[GO_KEY] as number) : null;
  const introMs = goAt != null ? Math.max(0, Math.min(tl.introMs, goAt)) : tl.introMs;
  const introRef = useRef(introMs);
  introRef.current = introMs;

  // ---- the shared computer ----
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const [sync, setSync] = useState<PcSync | null>(null);
  const labRef = useRef(lab);
  labRef.current = lab;
  useEffect(() => {
    const s = createPcSync({
      net, content: c, seed,
      teamSize: () => labRef.current?.teamSize ?? Math.max(1, net.teammates.length),
      clock: () => net.roundElapsedMs() - introRef.current,
      onChange: bump,
    });
    s.ensure();
    setSync(s);
    labRef.current?.onApi?.({ act: (m) => s.act(m), view: () => s.view(net.roundElapsedMs() - introRef.current) });
    return () => s.dispose();
  }, [net, c, seed]);

  // Re-render 5 times a second (clock, arrivals, sound levels).
  const [elapsed, setElapsed] = useState(() => net.roundElapsedMs());
  useEffect(() => {
    const id = setInterval(() => setElapsed(net.roundElapsedMs()), 200);
    return () => clearInterval(id);
  }, [net]);
  const now = elapsed - introMs; // play time
  // Once this phone has seen "done", it stays done (the finish time never changes).
  const doneAt = useRef<PC | null>(null);
  const live = sync?.view(now) ?? null;
  if (live && live.fin >= 0 && !doneAt.current) doneAt.current = live;
  const pc = doneAt.current ?? live;
  useEffect(() => { if (doneAt.current) sync?.seal(doneAt.current.fin); }, [sync, doneAt.current]); // eslint-disable-line react-hooks/exhaustive-deps

  const timeUp = timeLeftMs <= 0;
  const phase: 'intro' | 'play' | 'done' | 'timeup' =
    pc && pc.fin >= 0 ? 'done' : timeUp ? 'timeup' : now < 0 ? 'intro' : 'play';

  // ---- private UI (this phone only) ----
  const [sheet, setSheet] = useState<Sheet>(null);
  const [panel, setPanel] = useState(false); // the meeting's Participants panel
  const [note, setNote] = useState<string[] | null>(null); // the file open in Notepad
  const [opened, setOpened] = useState<OpenedFile | null>(null); // a non-text file open in its window (Photos, Setup, …)
  const [zoomApp, setZoomApp] = useState(false);            // the Zoom app's sign-in window
  const [typed, setTypedState] = useState<Typed>(NO_TYPING); // what I typed (this phone only, never sent)
  const setTyped = (patch: Partial<Typed>) => setTypedState((x) => ({ ...x, ...patch }));
  const [editing, setEditing] = useState<Field | null>(null); // the big typing box is open
  const loc = pc?.loc;
  const page = pc?.page;
  // Moving the computer closes my menus and windows and wipes anything typed.
  useEffect(() => { setSheet(null); setPanel(false); setNote(null); setOpened(null); setZoomApp(false); setEditing(null); setTypedState(NO_TYPING); }, [loc]);
  // A new page in Chrome (maybe a teammate's tap) replaces my "can't be reached" page.
  useEffect(() => { setTypedState((x) => ({ ...x, failed: '', url: '' })); setEditing((f) => (f === 'url' ? null : f)); }, [page]);
  const [toastText, setToastText] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toast = (text: string) => {
    setToastText(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastText(''), 1400);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // ---- sound ----
  const sound = useRef<Sound | null>(null);
  useEffect(() => {
    const s = createSound(c);
    sound.current = s;
    return () => { s.dispose(); sound.current = null; };
  }, [c]);
  const [ready, setReady] = useState(false);
  // Everyone online tapped "I'm ready" during the intro: start now (only the first write counts).
  const online = net.teammates.filter((m) => m.connected);
  const readyNow = { ready: online.filter((m) => shared[readyKeyOf(m.id)] || (m.id === net.me.id && ready)).length, total: online.length };
  const askedGo = useRef(false);
  useEffect(() => {
    if (goAt != null || askedGo.current || elapsed >= tl.introMs || readyNow.total === 0 || readyNow.ready < readyNow.total) return;
    askedGo.current = true;
    net.setOnce(GO_KEY, net.roundElapsedMs()).catch(() => { askedGo.current = false; });
  });
  const [localMute, setLocalMute] = useState(false);
  const unlock = () => sound.current?.unlock();
  const want = useMemo(() => {
    const on = !muted && !localMute && !paused && phase === 'play' && !!pc && (pc.loc === 'meeting' || pc.loc === 'bait');
    if (!pc || !on) return { enabled: false, noises: [], kazoo: 0, crickets: false };
    if (pc.loc === 'bait') return { enabled: true, noises: [], kazoo: 0, crickets: true }; // the empty Youth Group meeting
    const loud = sortPeople(present(pc)).filter((p) => p.mic);
    let kazoo = 0;
    for (const p of loud) if (p.troll && p.loudAt >= 0) kazoo = Math.max(kazoo, c.sound.kazooStart + (c.sound.kazooGrowPerSec * (now - p.loudAt)) / 1000);
    return { enabled: true, noises: loud.filter((p) => !p.troll).map((p) => ({ id: p.id, kind: p.noise })), kazoo, crickets: false, trollUrl: trollFile(c.trollSound) };
  }, [muted, localMute, paused, phase, pc, now, c]);
  useEffect(() => { sound.current?.update(want); }, [want]);

  // ---- teammates' taps ----
  const [ripples, setRipples] = useState<(TapMark & { key: string })[]>([]);
  const taps = useRef<ReturnType<typeof createTaps> | null>(null);
  useEffect(() => {
    const tp = createTaps(net, (m) => {
      const key = `${m.id}-${m.n}`;
      setRipples((r) => [...r.slice(-5), { ...m, key }]);
      setTimeout(() => setRipples((r) => r.filter((x) => x.key !== key)), 1600);
    });
    taps.current = tp;
    return () => tp.dispose();
  }, [net]);

  // ---- progress (reporter only, ≤ 1/s) and the end (every phone, once) ----
  const lastNote = useRef({ at: 0, note: '' });
  useEffect(() => {
    if (!isReporter || !pc || phase === 'intro') return;
    const note = hostNote(pc, untimed ? null : timeLeftMs, Math.max(0, now));
    const at = Date.now();
    if (note === lastNote.current.note || at - lastNote.current.at < 1000) return;
    lastNote.current = { at, note };
    onProgress?.(progressPercent(pc), note);
  });
  const { finish } = useFinishOnce(onFinish);
  useEffect(() => {
    if (phase !== 'done' && phase !== 'timeup') return;
    sound.current?.stopAll();
    const names = Object.fromEntries(net.teammates.map((m) => [m.id, m.name]));
    if (pc) finish(finalResult(c, pc, { playMs: tl.playMs, now, names, untimed }));
    else finish({ score: 0, detail: '0/6 ready', stats: { done: 0, finishSec: 0, reqs: 0, kazooSec: 0, bait: 0, muted: 0 }, awards: [] });
  });

  // ---- what to show ----
  const r = pc ? reqs(pc) : null;
  const glowList = pc && phase === 'play' ? glowIds(c, pc, glowReq(pc, now)) : [];
  const glowSet = new Set(glowList);
  // Taskbar clock. Timed: counts up to 10 AM as time runs out. Untimed: a
  // normal clock from 9:50 AM, one minute per minute, stops at 9:59.
  const minutesLeft = Math.ceil(Math.max(0, timeLeftMs) / 60_000);
  const clockMin = untimed ? Math.min(59, c.clockStartMin + Math.floor(Math.max(0, now) / 60_000)) : 60 - minutesLeft;
  const clock = `${c.clockHour}:${String(clockMin).padStart(2, '0')} AM`;
  const ui: Ui | null = pc ? {
    c, pc, now, sheet, toast, panel, setPanel, clock,
    act: (m) => { if (phase === 'play') sync?.act(m); },
    glow: (id) => glowSet.has(id),
    open: setSheet,
    note, setNote, opened, setOpened, zoomApp, setZoomApp: (on) => { setZoomApp(on); if (!on) setEditing(null); },
    typed, setTyped, editing, edit: setEditing,
  } : null;
  const privateKey = JSON.stringify([sheet, panel, note, opened, zoomApp]); // a private window opened: slide the view to it

  let hint = '';
  if (pc && r && phase === 'play') {
    const coming = stillComing(pc);
    const firstOpen = REQ_IDS.find((id) => !r[id] && pc.revealed[id] >= 0);
    if (pc.doneSince >= 0) hint = `⏳ ${t.holding}`;
    else if (REQ_IDS.every((id) => r[id]) && coming > 0) hint = `⏳ ${t.waitingFor(coming)}`;
    else if (firstOpen) hint = `${t.hint} ${c.reqs[firstOpen].hint}`;
  }

  return (
    <div className="av-root" onPointerDownCapture={unlock}>
      <style>{allCss}</style>
      <div className="av-top">
        <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {phase === 'intro' ? `⛪ ${c.title}` : phase === 'timeup' ? t.worshipStarted : untimed ? `⛪ ${t.getReady}` : `⛪ ${t.worshipIn} ${fmt(timeLeftMs)}`}
        </span>
        <button onClick={() => { unlock(); setLocalMute((m) => !m); }} aria-label={localMute ? t.unmuteLabel : t.muteLabel}
          style={{ padding: 0, width: 48, height: 44, minHeight: 44, fontSize: 22, background: localMute ? '#ffb3b3' : undefined }}>
          {localMute || muted ? t.mute : t.unmute}
        </button>
      </div>
      {phase === 'intro' && <Intro c={c} leftMs={-now} ready={ready} readyCount={readyNow} onReady={() => { unlock(); setReady(true); net.setOnce(readyKeyOf(net.me.id), true).catch(() => {}); }} />}
      {phase !== 'intro' && pc && r && (
        <>
          <Boxes c={c} done={phase === 'done' ? (Object.fromEntries(REQ_IDS.map((id) => [id, true])) as Record<ReqId, boolean>) : r} revealed={pc.revealed} />
          <div className="av-hint" role="status">{hint}</div>
        </>
      )}
      {phase === 'play' && ui && (
        <Viewer c={c} focusKey={`${ui.pc.loc}-${ui.pc.page}`} sheetKey={sheet || panel || note || opened || zoomApp ? privateKey : ''} glowKey={glowList.join(',')}
          onTap={(x, y) => taps.current?.send(x, y)}
          overlay={<>
            {toastText && <div className="av-toast" role="status" style={editing ? { top: 'auto', bottom: 12 } : undefined}>{toastText}</div>}
            {editing && <TypeBox ui={ui} field={editing} />}
          </>}>
          {/* the laptop screen: wallpaper + icons, the open window, private windows/menus, taskbar */}
          <Desktop ui={ui} />
          {ui.pc.loc === 'browser' && <Browser ui={ui} />}
          {ui.pc.loc === 'bait' && <Bait ui={ui} />}
          {ui.pc.loc === 'meeting' && <Meeting ui={ui} />}
          {sheet?.k === 'folder' && <Explorer ui={ui} path={sheet.path} back={sheet.back} />}
          {zoomApp && ui.pc.loc !== 'meeting' && ui.pc.loc !== 'bait' && <ZoomSignIn ui={ui} />}
          {note && <Notepad ui={ui} path={note} />}
          {opened && <FileWindow ui={ui} />}
          {sheet?.k === 'start' && <StartMenu ui={ui} />}
          <Taskbar ui={ui} />
          {ripples.map((m) => (
            <RemoteCursor key={m.key} name={m.name} x={m.x * c.vm.width} y={m.y * c.vm.height} color={cursorColor(m.id)} />
          ))}
        </Viewer>
      )}
      {phase === 'play' && !pc && <div style={{ flex: 1, display: 'grid', placeItems: 'center' }}>…</div>}
      {phase === 'done' && pc && <Done c={c} pc={pc} net={net} now={now} />}
      {phase === 'timeup' && <TimeUp c={c} count={r ? Object.values(r).filter(Boolean).length : 0} />}
    </div>
  );
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
