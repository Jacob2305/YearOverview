// Volunteer Day: the needy garden. The whole team shares one 5x5 garden,
// each on their own phone. The garden is one canvas driven by one animation
// loop (render/engine.ts); React only draws the top bar, tools and overlays.
// It starts with a one-tree practice on each phone (Practice.tsx, no timer);
// the garden opens when every connected teammate is ready (opening.ts).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { VolunteerDayContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { useSkipSection } from '../../ui/skipSection';
import { createPropClock } from './logic/clock';
import { awards, roundScore } from './logic/scoring';
import type { Tool } from './logic/types';
import { createGardenSync, type GardenSync } from './sync';
import { startEngine, type Engine, type HudInfo } from './render/engine';
import type { PlayerLook } from './render/garden';
import { EndCard, ToolBar, TopBar, Waiting, vdCss } from './Hud';
import { Practice } from './Practice';
import { isReady, OPEN_KEY, readyCount, splitTime } from './logic/opening';
import { watchOpening } from './opening';

/** Colour + symbol + initial for each teammate, by team order (never colour alone). */
export function playerLooks(c: VolunteerDayContent, net: RoundNet) {
  return (id: string): PlayerLook | null => {
    const team = net.teammates;
    const k = team.findIndex((p) => p.id === id);
    if (k < 0) return null;
    return { color: c.playerColors[k % c.playerColors.length], symbol: c.playerSymbols[k % c.playerSymbols.length], initial: (team[k].name.trim()[0] ?? '?').toUpperCase() };
  };
}

export interface LabHooks {
  players?: number; // team size for the rules (else the real team size)
  noDeath?: () => boolean;
  onReady?: (x: { sync: GardenSync; engine: Engine; clock: () => number } | null) => void;
  onOpening?: (x: { markReady: () => void } | null) => void; // lets the Lab tap "I'm ready" for you
}

export function Game(props: RoundProps<VolunteerDayContent>) {
  return <GardenGame {...props} />;
}

const clampTeam = (n: number) => Math.max(1, Math.min(6, n));

export function GardenGame({ content: c, seed, durationMs, timeLeftMs, paused, untimed, onProgress, onFinish, net: givenNet, lab }: RoundProps<VolunteerDayContent> & { lab?: LabHooks }) {
  // Fixed when the round starts. The practice may last until practiceMs (then
  // the garden opens by itself so it still fits before the round's cap).
  const { practiceMs, gardenMs } = useMemo(() => splitTime(c, durationMs), [c]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- clock: without a RoundNet, a pause-aware clock from the props ----
  const propClock = useMemo(() => createPropClock(), []);
  useEffect(() => { propClock.sync(durationMs - timeLeftMs, paused); }, [propClock, durationMs, timeLeftMs, paused]);

  // Solo (no net): a team of one in memory, so the same sync code runs.
  const net: RoundNet = useMemo(() => {
    if (givenNet) return givenNet;
    const fake = createFakeNet({ teams: [{ id: 'solo', name: 'Solo', color: '#e8505b', symbol: '●', members: [{ id: 'me', name: 'You', connected: true }] }] });
    fake.setClock(propClock.read);
    return fake.netFor('me');
  }, [givenNet, propClock]);

  // ---- when does the garden open? (shared "ready" flags + "open" time) ----
  const [, bump] = useState(0);
  const opening = useMemo(() => watchOpening(net, practiceMs, c.startCountdownMs, () => bump((n) => n + 1)), [net, practiceMs, c]);
  useEffect(() => opening.start(), [opening]);
  const gardenClock = () => opening.gardenClock();
  const [elapsed, setElapsed] = useState(() => net.roundElapsedMs());
  const open = elapsed >= opening.openAt();
  useEffect(() => {
    if (open) return;
    // Re-render about 4 times a second before the garden opens (countdown),
    // and ask to open once everyone online is ready (also when someone leaves).
    const t = setInterval(() => { opening.check(); setElapsed(net.roundElapsedMs()); }, 250);
    return () => clearInterval(t);
  }, [open, net, opening]);
  useEffect(() => {
    lab?.onOpening?.({ markReady: () => opening.markReady() });
    return () => lab?.onOpening?.(null);
  }, [opening]); // eslint-disable-line react-hooks/exhaustive-deps
  const shared = opening.shared();
  const meReady = isReady(shared, net.me.id);
  const starting = OPEN_KEY in shared;
  useSkipSection(!open && !starting, () => opening.openNow()); // the leader: straight to the real garden
  const secondsToOpen = Math.max(0, Math.ceil((opening.openAt() - elapsed) / 1000));

  const [tool, setTool] = useState<Tool>('seed');
  const [hintTool, setHintTool] = useState<Tool | null>(null); // the practice's arrow
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const [hud, setHud] = useState<HudInfo | null>(null);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [end, setEnd] = useState<{ title: string; points: number; finished: number; lost: number; awards: string[] } | null>(null);
  const overRef = useRef(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const syncRef = useRef<GardenSync | null>(null);
  const labRef = useRef(lab);
  labRef.current = lab;

  // ---- start sync + engine once ----
  useEffect(() => {
    const sync = createGardenSync({
      net, content: c, seed, gardenMs,
      players: () => clampTeam(labRef.current?.players ?? net.teammates.length),
      clock: gardenClock,
      noDeath: () => !!labRef.current?.noDeath?.(),
    });
    const engine = startEngine({
      canvas: canvasRef.current!, content: c, sync, me: net.me.id, clock: gardenClock, gardenMs,
      tool: () => toolRef.current,
      active: () => !overRef.current && gardenClock() >= 0,
      player: playerLooks(c, net),
      onHud: setHud,
      onLock: setLockedUntil,
    });
    syncRef.current = sync;
    engineRef.current = engine;
    const el = stageRef.current;
    const fit = () => el && engine.resize(el.clientWidth, el.clientHeight);
    fit();
    const ro = new ResizeObserver(fit);
    if (el) ro.observe(el);
    labRef.current?.onReady?.({ sync, engine, clock: gardenClock });
    // Dev builds only: a handle for automated browser tests.
    const w = window as unknown as { vdGame?: unknown };
    if (import.meta.env.DEV) w.vdGame = { sync, engine, clock: gardenClock };
    return () => {
      if (import.meta.env.DEV) delete w.vdGame;
      labRef.current?.onReady?.(null);
      ro.disconnect();
      engine.stop();
      sync.dispose();
      engineRef.current = null;
      syncRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net]);

  // The wrong-tool pause ends by itself.
  useEffect(() => {
    const wait = lockedUntil - performance.now();
    if (wait <= 0) return;
    const t = setTimeout(() => setLockedUntil(0), wait);
    return () => clearTimeout(t);
  }, [lockedUntil]);

  // ---- progress for the host (reporter only, at most once a second) ----
  const isReporter = givenNet ? net.isReporter : true;
  const players = clampTeam(lab?.players ?? net.teammates.length);
  const lastProgress = useRef({ at: 0, key: '' });
  useEffect(() => {
    if (!isReporter || !hud?.ready || end) return;
    const key = `${hud.points}|${hud.growing}|${hud.lost}`;
    const now = Date.now();
    if (key === lastProgress.current.key || now - lastProgress.current.at < 1000) return;
    lastProgress.current = { at: now, key };
    const g = syncRef.current?.garden();
    const target = g ? g.cfg.players : players;
    onProgress?.(Math.min(100, roundScore(c, hud.points, target)), `${hud.points} ${c.text.pts} · ${hud.growing} ${c.text.growing} · ${hud.lost} ${c.text.lost}`);
  });

  // ---- the end: garden time is up, every plot is a finished tree, or the host ended the round ----
  const { finish, isDone } = useFinishOnce(onFinish);
  const gardenOver = !!hud?.ready && hud.now >= gardenMs;
  useEffect(() => {
    if (isDone()) return;
    const allDone = !!hud?.ready && hud.allDone;
    if (!(timeLeftMs <= 0 || allDone || gardenOver)) return;
    overRef.current = true;
    const sync = syncRef.current;
    const g = sync?.garden();
    const s = engineRef.current?.stats() ?? hud;
    const points = s?.points ?? 0, finished = s?.finished ?? 0, lost = s?.lost ?? 0;
    const team = g?.cfg.players ?? players;
    const plots = sync ? Array.from({ length: sync.size }, (_, i) => sync.plot(i)) : [];
    const lines = awards(c, plots, net.teammates);
    setEnd({ title: allDone ? c.text.allDone : c.text.timeUp, points, finished, lost, awards: lines });
    finish({
      score: roundScore(c, points, team),
      detail: `${points} ${c.text.pts} · ${finished} ${c.text.trees} · ${lost} ${c.text.lost}`,
      stats: { points, finished, lost },
      awards: lines,
    });
  });

  const locked = lockedUntil > performance.now();
  // Practice until I tap "I'm ready" (phones that join after the opening go straight in).
  const inPractice = !open && !meReady;
  const { ready, total } = readyCount(net.teammates, shared);
  // The garden's own clock (3 min), only once it is open. Timed rounds also show the time to the opening.
  const gardenLeft = open && hud?.ready ? Math.max(0, gardenMs - hud.now) : null;
  const showOpenIn = starting || !untimed;

  return (
    <GameSurface>
      <style>{vdCss}</style>
      <div style={{
        position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', background: '#bfe8a0', color: '#3b2a20',
        paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)',
      }}>
        <TopBar c={c} timeLeftMs={gardenLeft} phase={hud?.ready && open ? hud.phase : null} points={hud?.points ?? 0} />
        <div ref={stageRef} style={{ flex: 1, minHeight: 0, position: 'relative', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
          <canvas ref={canvasRef} style={{ display: 'block', touchAction: 'none' }} />
          {inPractice && (
            <Practice c={c} tool={tool} onReady={() => opening.markReady()} onHint={setHintTool} />
          )}
          {!inPractice && !open && (
            <Waiting c={c} ready={ready} total={total} secondsLeft={showOpenIn ? secondsToOpen : null} />
          )}
          {open && !hud?.ready && (
            <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 20, fontWeight: 900 }}>{c.text.waiting}</div>
          )}
          {end && <EndCard c={c} {...end} />}
        </div>
        <ToolBar c={c} tool={tool} onTool={setTool} locked={locked && !inPractice} hint={inPractice ? hintTool : null} />
      </div>
    </GameSurface>
  );
}
