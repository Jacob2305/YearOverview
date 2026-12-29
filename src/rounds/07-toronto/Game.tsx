// Toronto: Hebrews word hints. Every phone of a team runs this at once.
// One synced timeline for the team (net.roundElapsedMs, paused by the host):
// per turn 12 s get ready, then 60 s where one guesser holds the phone on their
// forehead and the team gives spoken hints. The judge (next person up) marks
// GOT IT / PASS; tilting the guesser's phone does the same (bonus); with no
// judge the guesser's screen halves are buttons. See README.md.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { TorontoContent } from './content';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { GameSurface } from '../../ui/GameSurface';
import { applyAction, buildHistory, finalResult, readTurn, scoreFor, turnKey, turnPoints, type TurnRec } from './logic/cards';
import {
  judgeFor, liveTurn, makeOrder, makePlan, makeTimeline, momentAt, playStartMs, readPlan, turnCount, turnsStarted, type Moment,
} from './logic/turns';
import { checkWords, enabledWords, makeDeck } from './logic/words';
import { PLAN_KEY, readRemote, savePlan, sendAction, sendRemote, sendSkip, useTeamShared, useTeamStates } from './sync';
import { contentRotation, feedTilt, listenMotion, newTiltState, requestMotion, vibrate, type Sample, type Sign } from './tilt';
import { css, Flash, RemoteSwitch, useLandscape, type FlashInfo } from './screens/parts';
import { Ready, type Role, type TiltStatus } from './screens/Ready';
import { Guesser } from './screens/Guesser';
import { RemoteGuesser } from './screens/RemoteGuesser';
import { Judge } from './screens/Judge';
import { Teammate } from './screens/Teammate';
import { End } from './screens/End';

type MarkKind = 'got' | 'pass' | 'undo';

export function Game({ content: c, seed, durationMs, timeLeftMs, paused, untimed, onProgress, onFinish, net: givenNet }: RoundProps<TorontoContent>) {
  // ---- clock: without a RoundNet, build a pause-aware clock from the props ----
  const tick = useRef({ base: durationMs - timeLeftMs, at: performance.now(), paused, shown: 0 });
  useEffect(() => {
    tick.current = { ...tick.current, base: durationMs - timeLeftMs, at: performance.now(), paused };
  }, [durationMs, timeLeftMs, paused]);

  // Solo (no net): a team of one over an in-memory store, same code path as a real game.
  const net: RoundNet = useMemo(() => {
    if (givenNet) return givenNet;
    const fake = createFakeNet({ teams: [{ id: 'solo', name: 'Solo', color: '#e8505b', symbol: '●', members: [{ id: 'me', name: 'You', connected: true }] }] });
    fake.setClock(() => {
      const t = tick.current;
      const v = t.paused ? t.base : t.base + Math.min(1500, performance.now() - t.at);
      t.shown = Math.max(t.shown, v); // never backwards
      return t.shown;
    });
    return fake.netFor('me');
  }, [givenNet]);
  const me = net.me;

  // ---- fixed for this round: number of turns, turn order, timeline, deck ----
  const [setup] = useState(() => {
    const mates = net.teammates;
    const turns = turnCount([...net.teams.map((t) => t.members.length), mates.length]);
    const order = makeOrder(seed, me.teamId, mates.map((m) => m.id));
    const plan = makePlan(order, Object.fromEntries(mates.map((m) => [m.id, m.name])), turns);
    // Fixed (a host "+30 s" must not stretch the turns). Untimed (the normal
    // case now): durationMs is only a hidden safety cap, so the turns always
    // run at full length, back to back, and the round ends after the last one.
    // Timed: the turns shrink to fit durationMs (fast dev timers).
    return { turns, plan, tl: makeTimeline(c, turns, untimed ? 0 : durationMs) };
  });
  const tl = setup.tl;
  const words = useMemo(() => enabledWords(c), [c]);
  const deckSeed = `${seed}:${me.teamId}`;
  const deck = useMemo(() => makeDeck(words, deckSeed), [words, deckSeed]);
  useEffect(() => {
    if (import.meta.env.DEV) for (const p of checkWords(c, setup.turns)) console.warn(`[toronto] ${p}`);
  }, [c, setup.turns]);
  useEffect(() => { savePlan(net, setup.plan); }, [net, setup.plan]);

  // ---- live values: clock (10×/s), team data, teammates' small states ----
  const [elapsedNow, setElapsed] = useState(() => net.roundElapsedMs());
  useEffect(() => {
    const t = setInterval(() => setElapsed(net.roundElapsedMs()), 100);
    return () => clearInterval(t);
  }, [net]);
  const shared = useTeamShared(net);
  const states = useTeamStates(net);
  const plan = readPlan(shared[PLAN_KEY]) ?? setup.plan;
  const mates = net.teammates;
  // NOT IN PERSON MODE: the guesser's phone never shows the word (no forehead, no tilt).
  const remote = readRemote(shared);
  const setRemote = (on: boolean) => { sendRemote(net, on).catch(() => {}); };

  // The round ends by itself once the last turn (and the closing card) is over:
  // momentAt says 'done'. After time-up (host "End now" or the safety cap) keep
  // showing where play stopped and report the partial score.
  const playedUpTo = useRef(0);
  if (timeLeftMs > 0) playedUpTo.current = elapsedNow;
  const elapsed = playedUpTo.current;
  const raw = momentAt(tl, elapsed);
  const moment: Moment = timeLeftMs <= 0 ? { kind: 'done' } : raw;
  const started = turnsStarted(raw, tl);

  // ---- the team's cards: shared records, plus my own mark until it comes back ----
  const [pending, setPending] = useState<{ turn: number; rec: TurnRec } | null>(null);
  const recs = Array.from({ length: tl.turns }, (_, k) => {
    const s = readTurn(shared[turnKey(k)]);
    return pending && pending.turn === k && pending.rec.v > s.v ? pending.rec : s;
  });
  useEffect(() => {
    if (pending && readTurn(shared[turnKey(pending.turn)]).v >= pending.rec.v) setPending(null);
  }, [shared, pending]);
  const recsKey = recs.map((r) => `${r.v}.${r.c}.${Object.values(r.r ?? {}).join('')}`).join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const hist = useMemo(() => buildHistory(deck, deckSeed, recs, started), [deck, deckSeed, recsKey, started]);
  const points = hist.turns.reduce((s, t) => s + turnPoints(t), 0);

  // ---- who does what ----
  const focus = raw.kind === 'ready' || raw.kind === 'play' ? raw.turn : tl.turns - 1;
  const guesserId = plan.seq[focus] ?? me.id;
  const guesserName = plan.names[focus] ?? '?';
  const judgeId = judgeFor(plan, focus, mates);
  const judgeName = judgeId ? (mates.find((m) => m.id === judgeId)?.name ?? '?') : null;
  const role: Role = me.id === guesserId ? 'guesser' : me.id === judgeId ? 'judge' : 'teammate';
  const live = timeLeftMs > 0 ? liveTurn(tl, elapsed) : null;
  const liveJudge = live ? judgeFor(plan, live.turn, mates) : null;
  const iMark = !!live && (me.id === liveJudge || (!liveJudge && me.id === plan.seq[live.turn]));
  const guesserOnline = mates.find((m) => m.id === guesserId)?.connected ?? false;
  const word = hist.current >= 0 ? words[hist.current] : null;
  const liveRec = live ? recs[live.turn] : null;

  // ---- marking a card (judge buttons, tilt, tap halves: all the same) ----
  const mark = (kind: MarkKind) => {
    const lv = liveTurn(tl, net.roundElapsedMs());
    if (!lv || (hist.current < 0 && kind !== 'undo')) return;
    const rec = recs[lv.turn];
    const action = { turn: lv.turn, card: rec.c, kind };
    const next = applyAction(rec, action, lv.window);
    if (!next) return;
    setPending({ turn: lv.turn, rec: next }); // the next word shows straight away on this phone
    sendAction(net, action, lv.window)
      .then((r) => { if (!r.ok) setPending((p) => (p?.rec === next ? null : p)); })
      .catch(() => setPending((p) => (p?.rec === next ? null : p)));
  };
  const markRef = useRef(mark);
  markRef.current = mark;

  // ---- flashes and buzzes when a card is marked (from any phone) ----
  const [flash, setFlash] = useState<FlashInfo | null>(null);
  const lastSeen = useRef<{ turn: number; c: number } | null>(null);
  useEffect(() => {
    if (!live || !liveRec) return;
    const prev = lastSeen.current;
    lastSeen.current = { turn: live.turn, c: liveRec.c };
    if (!prev || prev.turn !== live.turn || prev.c === liveRec.c) return;
    const kind = liveRec.c < prev.c ? 'undo' : liveRec.r?.[String(liveRec.c - 1)] === 'g' ? 'g' : 'p';
    setFlash({ kind, at: Date.now() });
    if (c.vibrate && role === 'guesser') vibrate(kind === 'g' ? 60 : [30, 40, 30]);
  });
  // Time's up, and a buzz each second of the last 5 on the guesser's phone.
  const lastKind = useRef(raw.kind);
  useEffect(() => {
    const before = lastKind.current;
    lastKind.current = raw.kind;
    if (before === 'play' && raw.kind !== 'play') {
      setFlash({ kind: 'time', at: Date.now() });
      if (c.vibrate && role !== 'teammate') vibrate([120, 60, 120]);
    }
  });
  const secsLeft = raw.kind === 'play' ? Math.ceil(raw.leftMs / 1000) : 0;
  useEffect(() => {
    if (c.vibrate && role === 'guesser' && secsLeft > 0 && secsLeft <= c.warnSeconds) vibrate(40);
  }, [secsLeft, role, c.vibrate, c.warnSeconds]);

  // ---- the guesser's "I'm ready" and tilt (bonus: the turn never waits for it) ----
  const [readyTurn, setReadyTurn] = useState<number | null>(null);
  const [tiltStatus, setTiltStatus] = useState<TiltStatus>('idle');
  const downSign = useRef<Sign | null>(null);
  const tiltState = useRef(newTiltState());
  const gravity = useRef({ x: 0, y: 0, at: 0 });
  useEffect(() => { setReadyTurn(null); setTiltStatus('idle'); }, [focus]);

  const onReady = () => {
    setReadyTurn(focus);
    if (!c.tilt.enabled || remote) { setTiltStatus('off'); return; }
    setTiltStatus('asking');
    // Asked straight inside the tap (iPhones only allow it then).
    requestMotion().then((r) => {
      tiltState.current = newTiltState();
      downSign.current = null;
      setTiltStatus((s) => (s === 'asking' ? (r === 'granted' ? 'calibrating' : 'off') : s));
    });
  };
  // "Tilt down once to test": nothing in 5 s, or the turn starts first = buttons only.
  useEffect(() => {
    if (tiltStatus !== 'calibrating') return;
    const t = setTimeout(() => setTiltStatus((s) => (s === 'calibrating' ? 'off' : s)), c.tilt.calibrateMs);
    return () => clearTimeout(t);
  }, [tiltStatus, c.tilt.calibrateMs]);
  useEffect(() => {
    if (raw.kind === 'play' && tiltStatus === 'calibrating') setTiltStatus('off');
  }, [raw.kind, tiltStatus]);

  const listening = !remote && role === 'guesser' && readyTurn === focus && (tiltStatus === 'calibrating' || tiltStatus === 'on') &&
    (raw.kind === 'ready' || raw.kind === 'play') && timeLeftMs > 0;
  const statusRef = useRef(tiltStatus);
  statusRef.current = tiltStatus;
  useEffect(() => {
    if (!listening) return;
    // Removed again at the end of every turn (focus changes) or when tilt turns off.
    return listenMotion((s: Sample) => {
      gravity.current = { x: s.x ?? 0, y: s.y ?? 0, at: s.t };
      const r = feedTilt(tiltState.current, s, c.tilt);
      tiltState.current = r.state;
      if (!r.fired) return;
      if (statusRef.current === 'calibrating') {
        downSign.current = r.fired;
        setTiltStatus('on');
        if (c.vibrate) vibrate(60);
        return;
      }
      const now = net.roundElapsedMs();
      if (statusRef.current !== 'on' || now - playStartMs(tl, focus) < c.tilt.ignoreStartMs) return;
      markRef.current(r.fired === downSign.current ? 'got' : 'pass');
    });
  }, [listening, focus, net, tl, c.tilt, c.vibrate]);

  // Tell the team whether tilt works on the guesser's phone.
  const tiltOn = tiltStatus === 'on' && !remote;
  useEffect(() => {
    if (role === 'guesser') net.sendState({ k: focus, tilt: tiltOn ? 'on' : 'off' });
  }, [role, focus, tiltOn, net]);
  const guesserState = states[guesserId] as { k?: number; tilt?: string } | undefined;
  const teamNote = !remote && raw.kind === 'play' && guesserState?.k === focus && guesserState.tilt === 'off' ? c.text.tiltNoteJudge : null;

  // ---- skip my turn (or skip an absent guesser) ----
  const onSkip = raw.kind === 'ready' && (role === 'guesser' || (role === 'judge' && !guesserOnline))
    ? () => { sendSkip(net, plan, focus, guesserId, mates).catch(() => {}); }
    : null;

  // ---- progress (reporter only, ≤ 1/s) and the end (every phone, once) ----
  const isReporter = givenNet ? net.isReporter : true;
  const lastProgress = useRef({ at: 0, key: '' });
  useEffect(() => {
    if (!isReporter || timeLeftMs <= 0) return;
    const shownTurn = Math.min(tl.turns, Math.max(1, raw.kind === 'ready' ? raw.turn + 1 : started));
    const key = `${shownTurn}|${points}`;
    const now = Date.now();
    if (key === lastProgress.current.key || now - lastProgress.current.at < 1000) return;
    lastProgress.current = { at: now, key };
    // Never the words: the host screen only shows the turn and the points.
    onProgress?.((started / tl.turns) * 100, `${c.text.turn} ${shownTurn}/${tl.turns} · ${points} ${c.text.pts}`);
  });
  const { finish } = useFinishOnce(onFinish);
  useEffect(() => {
    if (moment.kind === 'done') finish(finalResult(c, hist, plan, words, Math.max(1, started)));
  });

  // ---- screens ----
  const rootRef = useRef<HTMLDivElement>(null);
  const landscape = useLandscape(rootRef);
  const rotation = role === 'guesser' && tiltOn && c.tilt.autoRotate && performance.now() - gravity.current.at < 1000
    ? contentRotation(gravity.current.x, gravity.current.y, landscape, downSign.current)
    : 0;

  let body;
  if (moment.kind === 'ready') {
    const prev = moment.turn > 0 ? hist.turns[moment.turn - 1] ?? null : null;
    body = (
      <Ready
        c={c} words={words} turn={moment.turn} turns={tl.turns} leftMs={moment.leftMs} countdownMs={tl.countdownMs}
        role={role} guesserName={guesserName} nextName={judgeName} guesserOffline={!guesserOnline}
        tapped={readyTurn === focus} tilt={tiltStatus} onReady={onReady} onSkip={onSkip}
        prevCards={prev} prevName={plan.names[moment.turn - 1] ?? ''}
        onGraceGot={live?.window === 'grace' && iMark ? () => mark('got') : null}
        remote={remote} onRemote={setRemote}
      />
    );
  } else if (moment.kind === 'play') {
    const canUndo = (liveRec?.c ?? 0) > 0;
    if (role === 'guesser' && remote) {
      body = <RemoteGuesser c={c} leftMs={moment.leftMs} judgeName={liveJudge ? judgeName : null} cards={hist.turns[moment.turn] ?? []} />;
    } else if (role === 'guesser') {
      body = <Guesser c={c} word={word} leftMs={moment.leftMs} rotation={rotation} landscape={landscape} halves={iMark} tiltOn={tiltOn} canUndo={canUndo} onMark={mark} />;
    } else if (iMark) {
      body = <Judge c={c} word={word} leftMs={moment.leftMs} guesserName={guesserName} judgeName={judgeName} landscape={landscape} canUndo={canUndo} onMark={mark} note={teamNote} />;
    } else {
      body = <Teammate c={c} word={word} leftMs={moment.leftMs} guesserName={guesserName} judgeName={liveJudge ? judgeName : null} note={teamNote} />;
    }
    // Forgot to switch it on before the turn: the judge and teammates still can (never off mid-turn).
    if (role !== 'guesser' && !remote) {
      body = <>{body}<div style={{ padding: '0 10px 8px', textAlign: 'center' }}><RemoteSwitch c={c} on={false} onChange={setRemote} small /></div></>;
    }
  } else {
    const s = scoreFor(c, points, Math.max(1, started));
    body = (
      <>
        {live?.window === 'grace' && iMark && (
          <div style={{ padding: '8px 12px 0' }}>
            <button onClick={() => mark('got')} style={{ width: '100%', fontSize: 28, background: '#2f9e5b', color: '#fff' }}>{c.text.gotSymbol} {c.text.gotIt} · {c.text.lastChance}</button>
          </div>
        )}
        <End c={c} words={words} lastCards={hist.turns[started - 1] ?? null} lastName={plan.names[started - 1] ?? ''} points={points} avg={s.avg} />
      </>
    );
  }

  return (
    <GameSurface>
      <style>{css}</style>
      <div ref={rootRef} className="tr-root" data-role={role} data-moment={moment.kind}>
        {body}
        <Flash c={c} flash={flash} soft={role !== 'guesser'} />
      </div>
    </GameSurface>
  );
}
