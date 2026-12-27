// The Hike: React only handles the overlays (text and buttons). The game
// itself runs in a canvas loop (engine/loop.ts) with the rules in sim.ts,
// so nothing that moves goes through React state.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { HikeContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { useFinishOnce, useTimeUp } from '../../ui/hooks';
import { createFakeNet } from '../../ui/fakeNet';
import { HikerSim, noLab, type LabFlags } from './sim';
import { Spectator } from './spectate';
import { drawFrame, makeArt } from './draw';
import { startLoop } from './engine/loop';
import { attachJoystick } from './engine/joystick';
import { fitCamera, followCamera, makeCamera } from './engine/camera';
import { makeVignette } from './render/trail';
import type { World } from './world';

/** Dev-only hooks used by Lab.tsx. The real game never passes these. */
export interface LabHooks {
  flags: LabFlags; // read live every frame
  onSim?: (sim: HikerSim | null) => void;
}

interface Hud {
  phase: string;
  section: string;
  myDeaths: number;
  tops: number;
  size: number;
  practiceLeft: number;
  banner: string | null;
  dead: boolean;
  deathText: string;
  respawnIn: number;
  top: boolean; // at the top: spectating
  watching: string | null;
  watchingTeam: string | null;
  canSwitchTeam: boolean;
  ownTeam: boolean;
  thumbHint: boolean;
  danger: boolean;
}

const HUD0: Hud = {
  phase: 'loading', section: '', myDeaths: 0, tops: 0, size: 1, practiceLeft: 0, banner: null,
  dead: false, deathText: '', respawnIn: 0, top: false, watching: null, watchingTeam: null, canSwitchTeam: false, ownTeam: true, thumbHint: true, danger: false,
};

/** Solo play (no `net`, e.g. the generic /dev harness): a team of one. */
function soloNet(clock: () => number): RoundNet {
  const fake = createFakeNet({
    teams: [{ id: 'solo', name: 'Solo', color: '#999', symbol: '', members: [{ id: 'me', name: 'You', connected: true }] }],
  });
  fake.setClock(clock);
  return fake.netFor('me');
}

export function Game(props: RoundProps<HikeContent> & { lab?: LabHooks }) {
  const { content: c } = props;
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const simRef = useRef<HikerSim | null>(null);
  const specRef = useRef<Spectator | null>(null);
  const [hud, setHud] = useState<Hud>(HUD0);
  const { finish, isDone } = useFinishOnce(props.onFinish);
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Smooth local clock for solo play, from the timeLeftMs prop.
  const clockRef = useRef({ left: props.timeLeftMs, at: performance.now(), paused: props.paused });
  if (clockRef.current.left !== props.timeLeftMs || clockRef.current.paused !== props.paused) {
    clockRef.current = { left: props.timeLeftMs, at: performance.now(), paused: props.paused };
  }

  useEffect(() => {
    const box = boxRef.current!, canvas = canvasRef.current!;
    const g = canvas.getContext('2d', { alpha: false })!;
    const lab = propsRef.current.lab;
    const flags = lab?.flags ?? noLab;
    const net = propsRef.current.net ?? soloNet(() => {
      const k = clockRef.current;
      const left = k.paused ? k.left : k.left - (performance.now() - k.at);
      return Math.max(0, propsRef.current.durationMs - Math.max(0, left));
    });
    const sim = new HikerSim(c, net, propsRef.current.durationMs, flags);
    const spec = new Spectator(sim);
    simRef.current = sim;
    specRef.current = spec;
    lab?.onSim?.(sim);
    const art = makeArt(c, g);
    const cam = makeCamera();
    cam.x = sim.me.x;
    cam.y = sim.me.y;
    let dpr = 1;
    let vignette: HTMLCanvasElement | null = null;

    const resize = () => {
      const w = box.clientWidth || 375, h = box.clientHeight || 600;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      fitCamera(cam, w, h, c.viewWidth, c.viewMinHeight);
      vignette = makeVignette(w, h, c.colors.fog);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);

    const canMove = () => !propsRef.current.paused && sim.me.alive && !sim.me.top && (sim.phase === 'practice' || sim.phase === 'play');
    const joy = attachJoystick(box, { radius: 52, deadZone: 0.12, lowerFraction: 1 });

    // At the top: swipe left/right to watch another hiker.
    let swipe: { x: number; y: number } | null = null;
    const swipeDown = (e: PointerEvent) => { if (sim.me.top) swipe = { x: e.clientX, y: e.clientY }; };
    const swipeUp = (e: PointerEvent) => {
      if (!swipe) return;
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      swipe = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) spec.next(dx < 0 ? 1 : -1);
    };
    box.addEventListener('pointerdown', swipeDown);
    box.addEventListener('pointerup', swipeUp);

    const onVis = () => sim.setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);

    let lastHud = '';
    let hudAt = 0;
    let progressAt = 0;
    let lastProgress = '';

    const loop = startLoop({
      stepMs: 1000 / 60,
      step(dt) {
        if (propsRef.current.paused || sim.phase === 'finished') return;
        sim.input = canMove() ? { x: joy.stick.x, y: joy.stick.y } : { x: 0, y: 0 };
        sim.step(dt);
      },
      render(perf) {
        const p = propsRef.current;
        // At the top I watch the teammates still climbing.
        const watching = sim.me.top || !spec.own ? spec.targetPos(perf, c.interpDelayMs) : null;
        const focus = watching ?? sim.me;
        followCamera(cam, focus.x, focus.y, 16);
        const now = sim.now();
        const sectionIdx = sectionAt(sim.world, watching ? sim.world.trail.progress(watching.x, watching.y) : sim.myS);
        const baseK = cam.k;
        if (flags.zoomOut) cam.k = baseK * 0.25;
        drawFrame(g, {
          c, world: sim.world, art, cam, dpr, now, perf, shown: spec.shown(), vignette,
          debug: flags.showHitboxes, stick: canMove() ? joy.stick : null, fps: flags.fps ? loop.fps() : null,
          gpsLost: c.sections[Math.min(sectionIdx, c.sections.length - 1)].gpsLost, wouldDie: perf < sim.wouldDieUntil,
        });
        cam.k = baseK;

        // Score: the round is over for the team.
        if (sim.phase === 'finished' && sim.result && !isDone()) finishRef.current(sim.result);

        // Host progress, at most once a second (only the reporter's counts).
        if (perf - progressAt > 1000 && sim.phase === 'play' && (!p.net || p.net.isReporter)) {
          progressAt = perf;
          const pr = sim.progress();
          const key = `${pr.percent}|${pr.note}`;
          if (key !== lastProgress) { lastProgress = key; p.onProgress?.(pr.percent, pr.note); }
        }

        // Overlays, a few times a second.
        if (perf - hudAt > 200) {
          hudAt = perf;
          const next = makeHud(c, sim, spec, now, sectionIdx, joy.stick.everUsed);
          const key = JSON.stringify(next);
          if (key !== lastHud) { lastHud = key; setHud(next); }
        }
      },
    });

    return () => {
      loop.stop();
      joy.destroy();
      ro.disconnect();
      box.removeEventListener('pointerdown', swipeDown);
      box.removeEventListener('pointerup', swipeUp);
      document.removeEventListener('visibilitychange', onVis);
      spec.destroy();
      sim.destroy();
      lab?.onSim?.(null);
      simRef.current = null;
      specRef.current = null;
    };
    // The game is set up once per mount; live values are read from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Time up: report what the team has so far.
  useTimeUp(props.timeLeftMs, () => {
    const sim = simRef.current;
    if (sim) finish(sim.finish());
  });

  const spec = specRef.current;
  const t = c.text;
  const timeLeft = Math.max(0, Math.ceil(props.timeLeftMs / 1000));
  // Untimed (the normal game): no clock, the hike ends when the whole team is at the top.
  const clock = props.untimed ? '' : `⏱ ${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, '0')} · `;

  return (
    <GameSurface style={{ background: c.colors.plateau }}>
      <div ref={boxRef} style={{ position: 'absolute', inset: 0, touchAction: 'none' }}>
        <canvas ref={canvasRef} style={{ display: 'block' }} />
        <div style={overlay}>
          {/* Top left: (time,) my deaths, section, who is at the top. */}
          <div style={{ ...pill, top: 8, left: 8 }}>
            <div>{hud.phase === 'practice' ? `⏱ ${t.practiceTitle} ${hud.practiceLeft}s` : `${clock}💀 ${hud.myDeaths} ${t.deathsLabel}`}</div>
            {hud.phase !== 'practice' && (
              <div style={{ fontWeight: 600 }}>{hud.section} · 🚩 {hud.tops}/{hud.size} {t.topLabel}</div>
            )}
          </div>

          {hud.banner && (
            <div style={{ ...banner, background: hud.danger ? '#5a1620' : '#1c211e' }}>{hud.banner}</div>
          )}

          {hud.thumbHint && !hud.dead && (
            <div style={thumb}>👇 {t.thumbHint}</div>
          )}

          {hud.dead && (
            <div style={deadPanel}>
              <div style={{ fontWeight: 900, fontSize: 18 }}>{hud.deathText}</div>
              <div>{t.respawnIn} {hud.respawnIn}…</div>
            </div>
          )}

          {hud.top && (
            <div style={deadPanel}>
              <div style={{ fontWeight: 900, fontSize: 18 }}>{t.spectating}</div>
              <div>
                {hud.watching ? `${t.watching} ${hud.watching}` : t.nobodyLeft}
                {!hud.ownTeam && hud.watchingTeam ? ` (${hud.watchingTeam})` : ''}
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', pointerEvents: 'auto' }}>
                <button className="secondary" aria-label="Previous hiker" onClick={() => spec?.next(-1)}>◀</button>
                <button className="secondary" aria-label="Next hiker" onClick={() => spec?.next(1)}>▶</button>
                {hud.canSwitchTeam && (
                  <button className="secondary" onClick={() => spec?.switchTeam()}>
                    {hud.ownTeam ? `👀 ${t.otherTeam}` : `↩ ${t.myTeam}`}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </GameSurface>
  );
}

/** Which section a distance along the trail is in (restStops split them). */
function sectionAt(w: World, s: number) {
  let i = 0;
  w.stopS.forEach((cs, k) => { if (s >= cs - 10) i = k + 1; });
  return i;
}

function makeHud(c: HikeContent, sim: HikerSim, spec: Spectator, now: number, sectionIdx: number, everUsed: boolean): Hud {
  const t = c.text;
  const perf = performance.now();
  const toast = sim.toasts[sim.toasts.length - 1]?.text ?? null;
  let banner: string | null = toast;
  let danger = false;
  if (sim.phase === 'loading') banner = '…';
  else if (sim.phase === 'practice') {
    if (!sim.me.alive) banner = t.deathText.practice;
    else if (!toast) banner = `${t.practiceHint} ${t.practiceOpensIn} ${Math.ceil((sim.practiceMs - now) / 1000)}s`;
  } else if (sim.phase === 'finished') {
    banner = `${t.finished} ${sim.result?.detail ?? ''}`;
  } else if (perf < sim.wouldDieUntil) {
    banner = t.wouldDie;
    danger = true;
  }
  const play = sim.phase === 'play';
  const dead = !sim.me.alive && play;
  const top = sim.me.top && play;
  return {
    phase: sim.phase,
    section: `${t.sectionLabel} ${sectionIdx + 1}: ${c.sections[Math.min(sectionIdx, c.sections.length - 1)].name}`,
    myDeaths: sim.v + (dead ? 1 : 0),
    tops: sim.tops(),
    size: sim.counted().length,
    practiceLeft: Math.max(0, Math.ceil((sim.practiceMs - now) / 1000)),
    banner,
    dead,
    deathText: dead ? t.deathText[sim.me.kind ?? 'squash'] ?? '' : '',
    respawnIn: dead ? Math.max(1, Math.ceil((sim.respawnAt - now) / 1000)) : 0,
    top,
    watching: top ? spec.targetName() : null,
    watchingTeam: top ? spec.teamName() : null,
    canSwitchTeam: spec.otherTeams().length > 0,
    ownTeam: spec.own,
    thumbHint: !everUsed && (sim.phase === 'practice' || sim.phase === 'play'), // no practice now: show it until the joystick is first used
    danger,
  };
}

const overlay: CSSProperties = {
  position: 'absolute', inset: 0, pointerEvents: 'none', fontSize: 16,
  fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif', color: '#ece6d8',
};
const pill: CSSProperties = {
  position: 'absolute', background: 'rgba(16,20,18,0.88)', border: '2px solid #4a5a50', borderRadius: 10,
  padding: '4px 10px', fontWeight: 800, lineHeight: 1.3, maxWidth: 'calc(100% - 112px)', // room for the compass
};
const banner: CSSProperties = {
  position: 'absolute', top: 92, left: '50%', transform: 'translateX(-50%)', width: 'min(88%, 340px)',
  border: '2px solid #4a5a50', borderRadius: 10, padding: '6px 10px', textAlign: 'center', fontWeight: 800, fontSize: 16,
};
const thumb: CSSProperties = {
  position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: 'calc(18% + env(safe-area-inset-bottom))',
  padding: '10px 14px', borderRadius: 999, border: '2px dashed rgba(255,255,255,0.6)', color: '#fff', fontWeight: 800,
  background: 'rgba(0,0,0,0.45)', whiteSpace: 'nowrap',
};
const deadPanel: CSSProperties = {
  position: 'absolute', left: 8, right: 8, bottom: 'calc(8px + env(safe-area-inset-bottom))', display: 'grid', gap: 6,
  maxWidth: 460, margin: '0 auto', // centred, not stretched, on a laptop
  background: 'rgba(16,20,18,0.92)', border: '2px solid #4a5a50', borderRadius: 12, padding: 10, textAlign: 'center',
};
