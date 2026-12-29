// Thanksgiving Bible Krillion: every player answers on their own phone, at
// their own pace, 30 s per question. Only a listed answer locks in: a guess
// that is not on the list (or already said) uses nothing, keep guessing; out
// of time = 0 points. Answer -> see your tier and points -> tap Next. After the
// last question, a player under the pass mark goes back to the questions
// where a better answer is still possible. Players who are finished wait
// until the whole team is done, and can watch any teammate who is still
// playing: their question, clock and typing, live (Watch.tsx).
//
// Each player saves their own progress under `p-<id>` in the team's shared
// values, so a reload keeps it. Answer lists are never shown, and only
// players who are finished see what a teammate types.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { KrillionContent } from './content';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { playedPrompts, type BankPrompt } from './logic/bank';
import { answerName, fillGuess, judgeGuess } from './logic/guess';
import {
  addTry, everyoneDone, finalResult, newerRecord, nextPrompt, NO_ANSWER, playerPoints, playerStatus, questionKey,
  questionLeftMs, recordKey, rulesFor, startKey, teamPoints, teamRows, teamScore, type Attempt, type PlayerRecord,
  type QuestionStart,
} from './logic/round';
import { Watch, type LiveView } from './Watch';
import { Climb, css, Leaves, TeamList, TeamStrip, TierBadge } from './parts';

type Suggestion = { promptIndex: number; answerIndex: number; draft: string };
/** The answer card shown until the player taps Next. */
type Shown = { index: number; typed: string; attempt: Attempt; bestBefore: number; retry: boolean; timedOut: boolean };

export function Game({ content: c, timeLeftMs, paused, onProgress, onFinish, net: givenNet }: RoundProps<KrillionContent>) {
  const prompts = useMemo(() => playedPrompts(c.prompts), [c.prompts]);
  const rules = useMemo(() => rulesFor(c, prompts.map((p) => p.prompt.id)), [c, prompts]);

  // Solo (no net): a team of one over an in-memory store, same code path as a real game.
  const net: RoundNet = useMemo(() => givenNet ?? createFakeNet({
    teams: [{ id: 'solo', name: 'Solo', color: '#e8505b', symbol: '●', members: [{ id: 'me', name: 'You', connected: true }] }],
  }).netFor('me'), [givenNet]);
  const me = net.me;

  // Re-draw 4 times a second: the question clock, and teammates going online/offline.
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 250);
    return () => clearInterval(t);
  }, []);

  // ---- the team's saved progress (mine included) ----
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => net.onShared(me.teamId, (s) => { setShared(s); setLoaded(true); }), [net, me.teamId]);
  // My own record as I just wrote it (shown before the network echoes it back).
  const [localRec, setLocalRec] = useState<PlayerRecord | null>(null);
  const myRec = newerRecord((shared[recordKey(me.id)] as PlayerRecord | undefined) ?? null, localRec);
  const rows = teamRows(myRec ? { ...shared, [recordKey(me.id)]: myRec } : shared, net.teammates, rules);
  const myPoints = playerPoints(myRec);
  const status = playerStatus(myRec, rules);

  // ---- where am I? ----
  const [shown, setShown] = useState<Shown | null>(null);
  const index = shown || !loaded ? null : nextPrompt(myRec, rules);
  const current: BankPrompt | null = index != null ? prompts[index] : null;
  const currentRec = current ? myRec?.a?.[current.prompt.id] : undefined;
  const isRetry = (currentRec?.n ?? 0) > 0;
  const timeUp = timeLeftMs <= 0;
  const allDone = loaded && everyoneDone(rows);

  // ---- the question clock (30 s), saved as q-<my id> so a reload keeps it ----
  const qKey = index != null ? questionKey(myRec, rules, index) : null;
  const [localStart, setLocalStart] = useState<QuestionStart | null>(null);
  const sharedStart = shared[startKey(me.id)] as QuestionStart | undefined;
  const start = sharedStart?.key === qKey ? sharedStart : localStart?.key === qKey ? localStart : null;
  const qLeft = qKey ? questionLeftMs(start, qKey, net.roundElapsedMs(), c.questionMs) : c.questionMs;
  useEffect(() => {
    // A question just opened that has no saved start yet: start its clock now.
    if (!qKey || !loaded || timeUp || start) return;
    const s: QuestionStart = { key: qKey, at: net.roundElapsedMs() };
    setLocalStart(s);
    net.updateShared<QuestionStart>(startKey(me.id), (cur) => (cur?.key === qKey ? undefined : s)).catch(() => {});
  });

  // ---- answering ----
  const [draft, setDraft] = useState('');
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [message, setMessage] = useState('');
  const [guesses, setGuesses] = useState(0); // replays the message's pop on every guess

  /** Save a try (a listed answer, a skip or time up) and show its card. */
  const lockIn = (i: number, attempt: Attempt, typed: string, timedOut = false) => {
    const id = rules.promptIds[i];
    const next = addTry(myRec, me.name, rules, i, attempt);
    if (!next) return;
    const before = myRec?.a?.[id];
    setLocalRec(next);
    net.updateShared<PlayerRecord>(recordKey(me.id), (cur) => addTry(cur, me.name, rules, i, attempt)).catch(() => {});
    setDraft(''); setSuggestion(null); setMessage('');
    // A skip goes straight on; an answer (or time up) shows its card until Next.
    if (attempt.key || timedOut) setShown({ index: i, typed, attempt, bestBefore: before?.p ?? 0, retry: (before?.n ?? 0) > 0, timedOut });
  };

  const inputRef = useRef<HTMLInputElement>(null);
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (index == null || !current || timeUp || qLeft <= 0) return;
    const confirmed = suggestion && suggestion.promptIndex === index && suggestion.draft === draft ? suggestion.answerIndex : undefined;
    const v = judgeGuess(current, c.points, myRec, draft, confirmed);
    setSuggestion(null);
    setMessage('');
    setGuesses((n) => n + 1);
    if (v.kind === 'lock') { lockIn(index, v.attempt, v.shown); return; }
    if (v.kind === 'empty') setMessage(c.text.empty);
    else if (v.kind === 'didYouMean') setSuggestion({ promptIndex: index, answerIndex: v.answerIndex, draft });
    else if (v.kind === 'ambiguous') setMessage(`${c.text.beSpecific} ${v.answerIndexes.slice(0, 3).map((x) => answerName(current, x)).join(' or ')}?`);
    else {
      // Not on the list, or already said here: no try used. Clear the box and keep guessing.
      setMessage(fillGuess(v.kind === 'invalid' ? c.text.invalidGuess : c.text.alreadySaid, v.guess));
      setDraft('');
    }
    inputRef.current?.focus({ preventScroll: true }); // keep the phone keyboard open
  };
  const skip = () => { if (index != null && !timeUp) lockIn(index, NO_ANSWER, ''); };

  // Out of time on this question: 0 points, the try is used, then the usual card + Next.
  useEffect(() => {
    if (index == null || shown || paused || timeUp || !start || qLeft > 0) return;
    lockIn(index, NO_ANSWER, '', true);
  });

  // Focus the box when a new question opens (opens the keyboard where allowed).
  useEffect(() => { if (index != null) inputRef.current?.focus({ preventScroll: true }); }, [index, shown]);

  // ---- what I am doing right now, for teammates who are finished and watching ----
  const watched = rows.some((r) => r.id !== me.id && r.connected && r.status !== 'playing');
  const lastSent = useRef({ at: 0, key: '' });
  useEffect(() => {
    if (!watched || !loaded) return;
    const live: LiveView = {
      q: qKey ?? '', draft, message,
      ...(shown ? { shown: { i: shown.index, typed: shown.typed, tier: shown.attempt.k, p: shown.attempt.p, timedOut: shown.timedOut } } : {}),
    };
    const key = JSON.stringify(live);
    const now = Date.now();
    if (key === lastSent.current.key || now - lastSent.current.at < 200) return; // the 250 ms tick tries again
    lastSent.current = { at: now, key };
    net.sendState(live);
  });

  // ---- progress (reporter only, ≤ 1/s) and the end (every phone, once) ----
  const isReporter = givenNet ? net.isReporter : true;
  const total = teamPoints(rows);
  const passedCount = rows.filter((r) => r.status === 'passed').length;
  const lastProgress = useRef({ at: 0, key: '' });
  useEffect(() => {
    if (!isReporter || !loaded) return;
    const key = `${total}|${passedCount}|${rows.length}`;
    const now = Date.now();
    if (key === lastProgress.current.key || now - lastProgress.current.at < 1000) return;
    lastProgress.current = { at: now, key };
    onProgress?.(teamScore(rows, c.passPoints), `${passedCount}/${rows.length} passed · ${total} ${c.text.pts}`);
  });
  const { finish } = useFinishOnce(onFinish);
  useEffect(() => {
    // Done when every online teammate has passed or run out of tries, or at the time cap.
    if (loaded && (timeUp || allDone)) finish(finalResult(c.passPoints, rows));
  });

  // ---- screens ----
  const qSecs = Math.ceil(qLeft / 1000);
  const triesLeft = currentRec ? rules.maxTries - currentRec.n : rules.maxTries;
  let body;
  if (!loaded) {
    body = <div style={{ margin: 'auto', fontSize: 20, fontWeight: 900 }}>…</div>;
  } else if (shown && !timeUp) {
    const a = shown.attempt;
    const p = prompts[shown.index];
    const better = a.p > shown.bestBefore;
    body = (
      <div style={{ display: 'flex', gap: 8, flex: 1, minHeight: 0, minWidth: 0, padding: '8px 8px 6px' }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, overflow: 'auto' }}>
          <div style={{ opacity: 0.85 }}>{p.prompt.emoji} {p.prompt.prompt}</div>
          <div className="bk-card" style={{ textAlign: 'center' }}>
            {shown.timedOut ? (
              <div style={{ fontSize: 26, fontWeight: 900 }}>{c.text.questionTimeUp}</div>
            ) : (
              <>
                <div style={{ opacity: 0.85 }}>{c.text.youSaid}</div>
                <div style={{ fontSize: 22, fontWeight: 900, overflowWrap: 'anywhere' }}>“{shown.typed}”</div>
              </>
            )}
            <div className="bk-land" style={{ display: 'inline-block', borderRadius: 999, margin: '6px 0' }}><TierBadge c={c} tier={a.k} big /></div>
            <div style={{ fontWeight: 900, fontSize: 20 }}>{shown.timedOut ? `${c.text.noAnswer}: 0 ${c.text.pts}` : a.k === 'miss' ? c.text.notOnList : `+${a.p} ${c.text.pts}`}</div>
            {shown.retry && (
              <div style={{ marginTop: 4, fontWeight: 800 }}>
                {better ? `🎉 ${c.text.newBest}` : `${c.text.notBetter}: ${shown.bestBefore} ${c.text.pts}`}
              </div>
            )}
          </div>
          <button onClick={() => setShown(null)} style={{ fontSize: 22, fontWeight: 900, minHeight: 60, background: '#ffd76a', color: '#3d2a00' }}>
            {c.text.next}
          </button>
        </div>
        <Climb c={c} tier={a.k} />
      </div>
    );
  } else if (current && index != null && !timeUp) {
    body = (
      <div style={{ display: 'flex', gap: 8, flex: 1, minHeight: 0, minWidth: 0, padding: '8px 8px 6px' }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, overflow: 'auto' }}>
          {isRetry && (
            <div className="bk-card" style={{ borderColor: '#ffd76a' }}>
              <div style={{ fontWeight: 900 }}>🔁 {c.text.retry}!</div>
              <div>{c.text.retryHelp}</div>
              <div>{c.text.bestHere}: <strong>{currentRec?.p ?? 0} {c.text.pts}</strong> · {triesLeft} {triesLeft === 1 ? c.text.tryLeft : c.text.triesLeft}</div>
            </div>
          )}
          <div className="bk-card" style={{ fontSize: 20, fontWeight: 900, lineHeight: 1.2, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ flex: 1 }}><span aria-hidden>{current.prompt.emoji} </span>{current.prompt.prompt}</span>
            {/* The question clock, as a number (not colour only). */}
            <span role="timer" aria-label={`${qSecs} seconds left`}
              style={{ flex: 'none', fontSize: 24, minWidth: 56, textAlign: 'center', borderRadius: 12, padding: '2px 6px', whiteSpace: 'nowrap',
                background: qSecs <= 10 ? '#ffd76a' : 'rgba(255,255,255,0.12)', color: qSecs <= 10 ? '#3d2a00' : undefined }}>
              {qSecs <= 10 ? '⏰' : '⏱'}{qSecs}{c.text.secondsLeft}
            </span>
          </div>
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                ref={inputRef} value={draft} maxLength={60}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={c.text.placeholder} aria-label={current.prompt.prompt}
                autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="go"
                style={{ flex: 1, minWidth: 0, width: 0, fontSize: 18, color: '#111', minHeight: 48 }}
              />
              <button type="submit" style={{ flex: 'none' }}>{c.text.submit}</button>
            </div>
            {suggestion && suggestion.promptIndex === index && suggestion.draft === draft && (
              <div className="bk-card pop" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px' }}>
                <span style={{ flex: 1 }}>{c.text.didYouMean} <strong>{current.answers[suggestion.answerIndex].name.split(' / ')[0]}</strong>?</span>
                <button type="submit" style={{ flex: 'none', background: '#7fe0d0' }}>{c.text.yes}</button>
              </div>
            )}
            {message && (
              <div key={guesses} role="alert" className="bk-card pop"
                style={{ fontWeight: 900, fontSize: 18, borderColor: '#ff8a8a', overflowWrap: 'anywhere' }}>{message}</div>
            )}
          </form>
          <button type="button" className="secondary" onClick={skip} style={{ alignSelf: 'flex-start' }}>{c.text.skip}</button>
        </div>
        <Climb c={c} tier={null} />
      </div>
    );
  } else {
    // Finished (passed / out of tries) or time up: wait for the team.
    const title = timeUp ? c.text.timeUp : allDone ? c.text.everyoneDone : status === 'passed' ? c.text.passedTitle : c.text.outTitle;
    const help = timeUp || allDone ? null : status === 'passed' ? c.text.passedHelp : c.text.outHelp;
    body = (
      <div style={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 44 }} aria-hidden>{status === 'passed' ? '🦃🎉' : '🦃🍂'}</div>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <div style={{ fontSize: 20 }}>{c.text.yourPoints}: <strong>{myPoints}</strong> / {c.passPoints}</div>
          {help && <div style={{ marginTop: 4 }}>{help}</div>}
        </div>
        {!timeUp && !allDone && <Watch c={c} net={net} rows={rows} prompts={prompts} rules={rules} shared={shared} />}
        <TeamList c={c} rows={rows} meId={me.id} />
        <div style={{ fontWeight: 900, textAlign: 'center' }}>🦃 {c.text.team} {total} {c.text.pts}</div>
      </div>
    );
  }

  const playing = loaded && !timeUp && (shown || current);
  const secs = Math.max(0, Math.ceil(timeLeftMs / 1000));
  const frac = Math.min(1, myPoints / Math.max(1, c.passPoints));
  const headerLeft = current && index != null && !shown
    ? `${isRetry ? `🔁 ${c.text.question} ${index + 1}` : `${c.text.question} ${index + 1}/${prompts.length}`}`
    : c.text.brand;
  return (
    <div className="bk-root">
      <style>{css}</style>
      <Leaves />
      <div className="bk-col" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '6px 10px 2px', fontWeight: 900, position: 'relative' }}>
        <span>{headerLeft}</span>
        {!timeUp && secs <= 60 && <span aria-label="time left">⏱ {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')} {c.text.timeLeft}</span>}
        <span style={{ whiteSpace: 'nowrap' }}>⭐ {myPoints}/{c.passPoints}</span>
      </div>
      {/* My points toward the pass mark. */}
      <div className="bk-col" style={{ padding: '2px 10px' }}>
        <div role="img" aria-label={`${c.text.goal}: ${myPoints} of ${c.passPoints} ${c.text.pts}`}
          style={{ height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${frac * 100}%`, background: frac >= 1 ? '#7fe0d0' : '#ffd76a', transition: 'width 0.6s ease-out' }} />
        </div>
      </div>
      <div className="bk-col" style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }}>{body}</div>
      {playing && <TeamStrip c={c} rows={rows} meId={me.id} />}
    </div>
  );
}
