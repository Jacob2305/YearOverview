// New Faces (side stop): every player on their own phone, at their own pace.
// Part 1: type the newcomer's name (💡 hint = a funny picture).
// Part 2: bowl at Tung Tung pins until a spare or strike (or out of frames).
// Players who are done wait for the team (and can bowl for fun).
//
// Each player saves their progress under `p-<id>` in the team's shared values
// (logic/progress.ts), so a reload resumes. The round ends when every online
// teammate is done, or at the time cap.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { NewFacesContent } from './content';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { useSkipSection } from '../../ui/skipSection';
import { isRightAnswer } from './logic/answer';
import { ALL_PINS, frameResult, type FrameResult } from './logic/bowling';
import {
  bestFrame, everyoneDone, finalResult, newerRecord, playerPoints, recordKey, stageOf, teamRows, teamScore,
  withAnswer, withFrame, withHint, type PlayerRecord, type PlayerRow,
} from './logic/progress';
import { Lane } from './Lane';
import { loadPinSprite, type PinSprite } from './pinArt';
import { css, fill, frameText, HintModal, keepAboveKeyboard, TeamList } from './parts';

/** The frame being bowled right now (not saved until it ends). */
// `ball` counts up for every new ball, so the lane resets its deck.
interface FrameState { ball: number; rolls: number[]; standing: number[]; message: string; result: FrameResult | null; rolling: boolean; thrown?: boolean }
let ballCount = 0;
const newFrame = (): FrameState => ({ ball: ++ballCount, rolls: [], standing: [...ALL_PINS], message: '', result: null, rolling: true });

const SKIP_KEY = 'skip-question';

export function Game({ content: c, timeLeftMs, paused, untimed, onProgress, onFinish, net: givenNet }: RoundProps<NewFacesContent>) {
  // Solo (no net): a team of one over an in-memory store, same code path as a real game.
  const net: RoundNet = useMemo(() => givenNet ?? createFakeNet({
    teams: [{ id: 'solo', name: 'Solo', color: '#e8505b', symbol: '●', members: [{ id: 'me', name: 'You', connected: true }] }],
  }).netFor('me'), [givenNet]);
  const me = net.me;

  // Re-draw now and then: teammates going online/offline.
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  // ---- the team's saved progress (mine included) ----
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => net.onShared(me.teamId, (s) => { setShared(s); setLoaded(true); }), [net, me.teamId]);
  const [localRec, setLocalRec] = useState<PlayerRecord | null>(null);
  const myRec = newerRecord((shared[recordKey(me.id)] as PlayerRecord | undefined) ?? null, localRec);
  const rows: PlayerRow[] = teamRows(myRec ? { ...shared, [recordKey(me.id)]: myRec } : shared, net.teammates, c);
  const stage = stageOf(myRec, c);
  const timeUp = timeLeftMs <= 0;
  const allDone = loaded && everyoneDone(rows);

  /** Save a change to my record (shown at once, then written to the team). */
  const save = (change: (cur: PlayerRecord | null) => PlayerRecord | undefined) => {
    const next = change(myRec);
    if (!next) return;
    setLocalRec(next);
    net.updateShared<PlayerRecord>(recordKey(me.id), change).catch(() => {});
  };

  // ---- the pin picture ----
  const [sprite, setSprite] = useState<PinSprite | null>(null);
  useEffect(() => {
    let alive = true;
    loadPinSprite(c).then((s) => { if (alive) setSprite(s); });
    return () => { alive = false; };
  }, [c]);

  // ---- Part 1: the question ----
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');
  const [wrong, setWrong] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (timeUp || stage !== 'question') return;
    if (!draft.trim()) { setMessage(c.text.empty); return; }
    if (isRightAnswer(draft, c.answers, c.maxTypos)) {
      save((cur) => withAnswer(cur, me.name, false));
      setCelebrate(true);
      setMessage('');
      return;
    }
    setWrong((n) => n + 1);
    setMessage(c.text.wrong);
    setDraft('');
    inputRef.current?.focus({ preventScroll: true });
  };
  const openHint = () => { setShowHint(true); save((cur) => withHint(cur, me.name)); };
  const giveUp = () => { save((cur) => withAnswer(cur, me.name, true)); setCelebrate(true); };

  // The leader's skip of the question: a team flag; every phone still on it is told the answer.
  useSkipSection(!timeUp && rows.some((r) => r.connected && r.stage === 'question'), () => { net.setOnce(SKIP_KEY, true).catch(() => {}); });
  useEffect(() => { if (loaded && shared[SKIP_KEY] && stage === 'question') giveUp(); });

  // ---- Part 2: bowling ----
  const [frame, setFrame] = useState<FrameState>(newFrame);
  const [practice, setPractice] = useState(false);
  const framesDone = myRec?.f ?? 0;
  const onRolled = (knocked: number[], standingAfter: number[], gutter: boolean) => {
    const rolls = [...frame.rolls, knocked.length];
    const result = frameResult(rolls, c.ballsPerFrame);
    let msg = gutter && knocked.length === 0 ? c.text.gutter : fill(c.text.pinsDown, knocked.length);
    if (result?.kind === 'strike') msg = c.text.strike;
    else if (result?.kind === 'spare') msg = c.text.spare;
    else if (result) msg = `${msg} · ${fill(c.text.open, result.pins)}`;
    setFrame((f) => ({ ...f, rolls, standing: standingAfter, message: msg, result, rolling: false, thrown: false }));
    if (result && !practice) save((cur) => withFrame(cur, me.name, c, result));
  };
  const nextBall = () => setFrame((f) => ({ ...f, ball: ++ballCount, message: '', rolling: true }));
  const nextFrame = () => setFrame(newFrame());
  // A finished frame's message stays on screen until the player taps on, even if that frame finished the round for them.
  const showingResult = !!frame.result && !frame.rolling;

  // ---- progress (reporter only, ≤ 1/s) and the end (every phone, once) ----
  const isReporter = givenNet ? net.isReporter : true;
  const doneCount = rows.filter((r) => r.stage === 'done').length;
  const score = teamScore(rows);
  const lastProgress = useRef({ at: 0, key: '' });
  useEffect(() => {
    if (!isReporter || !loaded) return;
    const key = `${score}|${doneCount}|${rows.length}`;
    const now = Date.now();
    if (key === lastProgress.current.key || now - lastProgress.current.at < 1000) return;
    lastProgress.current = { at: now, key };
    onProgress?.(score, `${doneCount}/${rows.length} done`);
  });
  const { finish } = useFinishOnce(onFinish);
  useEffect(() => {
    if (loaded && (timeUp || allDone)) finish(finalResult(rows, c));
  });

  // ---- screens ----
  const myPoints = playerPoints(myRec, c);
  let body;
  if (!loaded) {
    body = <div style={{ margin: 'auto', fontSize: 20, fontWeight: 900 }}>…</div>;
  } else if (celebrate && !timeUp) {
    body = (
      <div className="nf-center">
        <div className="nf-card nf-win pop" role="status">
          <div style={{ fontSize: 56, lineHeight: 1.1 }} aria-hidden>🎉👋</div>
          <h2 style={{ margin: '6px 0 0', fontSize: 24 }}>{c.text.welcome}</h2>
        </div>
        <button className="nf-big nf-go" onClick={() => { setCelebrate(false); setFrame(newFrame()); }}>{c.text.toBowling}</button>
      </div>
    );
  } else if (stage === 'question' && !timeUp) {
    body = (
      <div className="nf-scroll">
        <div className="nf-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="nf-q"><span aria-hidden>🙋 </span>{c.question}</div>
          <form onSubmit={submit} style={{ display: 'flex', gap: 8 }}>
            <input
              ref={inputRef} value={draft} maxLength={40}
              onChange={(e) => setDraft(e.target.value)} onFocus={keepAboveKeyboard}
              placeholder={c.text.answerPlaceholder} aria-label={c.question} className="nf-input"
              autoCapitalize="words" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="go"
            />
            <button type="submit" style={{ flex: 'none' }}>{c.text.submit}</button>
          </form>
          {message && <div key={wrong} role="alert" className="nf-msg">❌ {message}</div>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className="secondary" onClick={openHint}>{c.text.hint}</button>
          {!myRec?.h && c.points.answer > c.points.answerWithHint && <span style={{ opacity: 0.75 }}>{fill(c.text.hintCost, c.points.answer - c.points.answerWithHint)}</span>}
          {wrong >= c.giveUpAfterWrong && <button type="button" className="secondary" onClick={giveUp}>{c.text.giveUp}</button>}
        </div>
        <TeamList c={c} rows={rows} meId={me.id} />
      </div>
    );
  } else if ((stage === 'bowling' || practice || showingResult) && !timeUp) {
    // Frame number: the one being bowled (saved frames + 1, unless it just ended).
    const frameNo = practice ? null : Math.min(c.maxFrames, framesDone + (frame.result ? 0 : 1));
    const best = bestFrame(myRec);
    const canMore = practice || stage === 'bowling';
    body = (
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <div className="nf-bar">
          <span>{practice ? `🎳 ${c.text.practiceNote}` : `${c.text.frame} ${frameNo}/${c.maxFrames} · ${c.text.ball} ${Math.min(c.ballsPerFrame, frame.rolls.length + (frame.result ? 0 : 1))}`}</span>
          {!practice && best && <span>{c.text.best}: {frameText(c, best)}</span>}
        </div>
        <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
          <Lane
            lane={c.lane} sprite={sprite} pinHeightPx={c.pinCut.pinHeightPx}
            standing={frame.standing} rollKey={frame.ball}
            canThrow={frame.rolling && !paused} paused={paused} playSpeed={c.playSpeed}
            onThrow={() => setFrame((f) => ({ ...f, thrown: true }))} onRolled={onRolled}
          />
          {frame.rolling && !frame.thrown && frame.rolls.length === 0 && (
            <div className="nf-tip">{c.text.bowlingGoal}<br />{c.text.pullHelp}</div>
          )}
          {!frame.rolling && frame.message && (
            <div className="nf-result">
              <div className={`nf-card pop${frame.result && frame.result.kind !== 'open' ? ' nf-win' : ''}`} role="status"
                style={{ textAlign: 'center', fontSize: frame.result && frame.result.kind !== 'open' ? 26 : 22, fontWeight: 900 }}>
                {frame.result?.kind === 'strike' ? '🎳 ' : frame.result?.kind === 'spare' ? '✨ ' : ''}{frame.message}
              </div>
              {!frame.result ? (
                <button className="nf-big" onClick={nextBall}>{c.text.nextBall}</button>
              ) : canMore ? (
                <button className="nf-big" onClick={nextFrame}>{c.text.nextFrame}</button>
              ) : (
                <button className="nf-big" onClick={() => setFrame({ ...newFrame(), rolling: false })}>{c.text.finish}</button>
              )}
              {practice && <button className="secondary" onClick={() => { setPractice(false); setFrame(newFrame()); }}>{c.text.stopPractice}</button>}
            </div>
          )}
        </div>
      </div>
    );
  } else {
    // Done (or time up): wait for the team.
    const title = timeUp ? c.text.timeUp : allDone ? c.text.everyoneDone : c.text.doneTitle;
    const best = bestFrame(myRec);
    body = (
      <div className="nf-scroll" style={{ textAlign: 'center' }}>
        <div className="nf-card nf-win pop" role="status" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 48, lineHeight: 1.1 }} aria-hidden>{best?.kind === 'strike' ? '🎳🎉' : '🎳'}</div>
          <h2 style={{ margin: 0, fontSize: 24 }}>{title}</h2>
          {best && <div style={{ fontSize: 20, fontWeight: 900 }}>{frameText(c, best)}</div>}
          <div style={{ fontSize: 20 }}>{c.text.yourScore}: <strong>{myPoints}</strong> {c.text.pts}</div>
        </div>
        {!timeUp && !allDone && <div style={{ fontWeight: 800 }}>⏳ {c.text.waiting.replace('{done}', String(doneCount)).replace('{total}', String(rows.length))}</div>}
        {!timeUp && !allDone && (
          <button className="nf-big" onClick={() => { setPractice(true); setFrame(newFrame()); }}>{c.text.practice}</button>
        )}
        <TeamList c={c} rows={rows} meId={me.id} />
      </div>
    );
  }

  const secs = Math.max(0, Math.ceil(timeLeftMs / 1000));
  return (
    <div className="nf-root">
      <style>{css}</style>
      {/* Phone-width column, centred on a computer (the lane too). */}
      <div className="nf-col">
        <div className="nf-head">
          <span className="nf-tag">{stage === 'question' && !celebrate ? `❓ ${c.title}` : `🎳 ${c.text.bowlingTitle}`}</span>
          {!untimed && !timeUp && secs <= 60 && <span aria-label="time left">⏱ {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</span>}
          <span style={{ whiteSpace: 'nowrap' }}>⭐ {myPoints}</span>
        </div>
        <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{body}</div>
      </div>
      {showHint && <HintModal c={c} onClose={() => setShowHint(false)} />}
    </div>
  );
}
