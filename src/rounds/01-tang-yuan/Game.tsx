// Tang Yuan Kitchen: the whole team shares one kitchen, each on their own phone.
//
// The round has two parts, on the shared round clock (net.roundElapsedMs):
//   1. Tutorial: a one-screen picture how-to, then a practice kitchen on this
//      phone only. Done (or skipped) = "ready". When every connected teammate
//      is ready, the kitchen opens after a short countdown. Untimed round
//      (game.config timer: false): no time limit for this part (only the
//      hidden safety cap). Timed: it also opens when content.tutorialMs is up.
//   2. The real shared kitchen (content.kitchenMs).
// A phone that joins or reloads late goes straight to the kitchen.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { TangYuanContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { useSkipSection } from '../../ui/skipSection';
import { EndCard } from './Hud';
import { KitchenScreen } from './KitchenScreen';
import { HowTo, Practice, Waiting } from './Tutorial';
import { settle } from './logic/kitchen';
import { isReady, OPEN_KEY, readyCount } from './logic/opening';
import { roundScore, starText, starsFor, targetsFor } from './logic/scoring';
import type { Engine, HudUi } from './play/engine';
import { watchOpening } from './play/opening';
import { splitTime } from './play/timing';

const clampTeam = (n: number) => Math.max(1, Math.min(6, n));

export interface LabHooks {
  players?: number; // override the team size used for star targets
  onEngine?: (e: Engine | null) => void;
}

export function Game(props: RoundProps<TangYuanContent>) {
  return <KitchenGame {...props} />;
}

type Step = 'howto' | 'practice';

export function KitchenGame({ content: c, seed, durationMs, timeLeftMs, paused, untimed, onProgress, onFinish, net: givenNet, lab }: RoundProps<TangYuanContent> & { lab?: LabHooks }) {
  // Untimed: practice as long as you like; the kitchen only opens early when everyone is ready
  // (it opens by itself just before the hidden safety cap, so the 3 minutes still fit).
  const { tutorialMs, kitchenMs, countdownMs } = useMemo(
    () => (untimed
      ? { tutorialMs: Math.max(0, durationMs - c.kitchenMs - 5000), kitchenMs: c.kitchenMs, countdownMs: c.startCountdownMs }
      : splitTime(c, durationMs)),
    [c, durationMs, untimed]);

  // ---- clock: without a RoundNet, build a pause-aware clock from the props ----
  const tick = useRef({ base: durationMs - timeLeftMs, at: performance.now(), paused, shown: 0 });
  useEffect(() => {
    tick.current = { ...tick.current, base: durationMs - timeLeftMs, at: performance.now(), paused };
  }, [durationMs, timeLeftMs, paused]);
  const soloElapsed = () => {
    const t = tick.current;
    const v = t.paused ? t.base : t.base + Math.min(1500, performance.now() - t.at);
    t.shown = Math.max(t.shown, v); // never backwards
    return t.shown;
  };

  // Solo (no net): a team of one over an in-memory store, same code path as multiplayer.
  const net: RoundNet = useMemo(() => {
    if (givenNet) return givenNet;
    const fake = createFakeNet({ teams: [{ id: 'solo', name: 'Solo', color: '#e8505b', symbol: '●', members: [{ id: 'me', name: 'You', connected: true }] }] });
    fake.setClock(soloElapsed);
    return fake.netFor('me');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [givenNet]);
  const teamSize = () => clampTeam(lab?.players ?? net.teammates.length);

  // ---- when does the kitchen open? (shared "ready" flags + "open" time) ----
  const [, bump] = useState(0);
  const opening = useMemo(() => watchOpening(net, tutorialMs, countdownMs, () => bump((n) => n + 1)), [net, tutorialMs, countdownMs]);
  useEffect(() => opening.start(), [opening]);
  const [step, setStep] = useState<Step>('howto');
  const [practiced, setPracticed] = useState(false);

  // Re-render about 4 times a second before the kitchen opens (countdowns),
  // and ask to open early once everyone online is ready.
  const [elapsed, setElapsed] = useState(() => net.roundElapsedMs());
  const open = elapsed >= opening.openAt();
  useEffect(() => {
    if (open) return;
    const t = setInterval(() => { opening.check(); setElapsed(net.roundElapsedMs()); }, 250);
    return () => clearInterval(t);
  }, [open, net, opening]);

  const shared = opening.shared();
  const meReady = isReady(shared, net.me.id);
  const secondsLeft = Math.max(0, Math.ceil((opening.openAt() - elapsed) / 1000));
  const starting = OPEN_KEY in shared;
  const limitLeft = untimed && !starting ? null : secondsLeft; // null = no clock on the how-to / practice
  const markReady = (didPractice: boolean) => { setPracticed(didPractice); opening.markReady(); };

  useSkipSection(!open && !starting, () => opening.openNow()); // the leader: straight to the real kitchen

  // ---- the real kitchen's HUD (for score, progress and the end) ----
  const [hud, setHud] = useState<HudUi | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const labRef = useRef(lab);
  labRef.current = lab;
  const onEngine = (e: Engine | null) => { engineRef.current = e; labRef.current?.onEngine?.(e); };

  const players = hud?.players ?? teamSize();
  const targets = targetsFor(players, c.starTargets);
  const isReporter = givenNet ? net.isReporter : true;
  const lastProgress = useRef({ at: 0, key: '' });
  useEffect(() => {
    if (!isReporter || !hud?.ready) return;
    const stars = starsFor(hud.points, targets);
    const k = `${hud.points}|${stars}`;
    const now = Date.now();
    if (k === lastProgress.current.key || now - lastProgress.current.at < 1000) return;
    lastProgress.current = { at: now, key: k };
    onProgress?.(Math.min(100, (hud.points / targets[2]) * 100), `${hud.points} ${c.text.pts} ${starText(stars)}`);
  });

  const { finish, isDone } = useFinishOnce(onFinish);
  const over = !!hud?.ready && hud.now >= hud.endAt;
  useEffect(() => {
    if (isDone() || !(timeLeftMs <= 0 || over)) return;
    const v = engineRef.current?.view();
    const k = v ? settle(v, v.cfg.endAt) : null;
    const points = k?.points ?? 0, served = k?.served ?? 0, missed = k?.missed ?? 0;
    const t = targetsFor(k?.players ?? teamSize(), c.starTargets);
    const stars = starsFor(points, t);
    finish({
      score: roundScore(points, t),
      detail: `${points} ${c.text.pts} · ${served} ${c.text.served} · ${missed} ${c.text.missed}`,
      stats: { points, stars, served, missed },
    });
  });

  // ---- what to show ----
  const tutorial = !open && !meReady;
  let screen;
  if (tutorial && step === 'howto') {
    screen = <HowTo content={c} secondsLeft={limitLeft} onPractice={() => setStep('practice')} onSkip={() => markReady(false)} />;
  } else if (tutorial) {
    screen = <Practice content={c} secondsLeft={limitLeft} onDone={() => markReady(true)} onSkip={() => markReady(false)} />;
  } else {
    const { ready, total } = readyCount(net.teammates, shared);
    const overlay = !open
      ? <Waiting content={c} practiced={practiced} ready={ready} total={total} secondsLeft={secondsLeft} noLimit={limitLeft == null} starting={starting} />
      : (over || timeLeftMs <= 0)
        ? <EndCard content={c} points={hud?.points ?? 0} served={hud?.served ?? 0} missed={hud?.missed ?? 0} targets={targets} />
        : null;
    screen = (
      <KitchenScreen
        content={c} net={net} seed={seed} kitchenMs={kitchenMs}
        clock={opening.kitchenClock} players={teamSize}
        onHud={setHud} onEngine={onEngine} overlay={overlay}
      />
    );
  }
  return <GameSurface>{screen}</GameSurface>;
}
