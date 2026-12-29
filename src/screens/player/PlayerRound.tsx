// The phone holder's screen: runs the round's minigame and reports to Firebase.
// Rounds know nothing about this: they just get props and call onFinish.
// In `everyonePlays` rounds every player of a team runs the game at once and
// gets `net`; only the holder's phone (the "reporter") writes the score.
// Everyone finishes before the team goes back to the trail: a phone whose
// game is over while the team still plays shows a "waiting for your team"
// spectate card (the round's TeammateView if it has one) until the round ends.
import { useEffect, useMemo, useRef, useState } from 'react';
import { actingLeader, createRoundNet, requestPass, saveRoundStats, setGo, skipKey, submitRound, type Fb, type Room, type Submission } from '../../core/room';
import type { PlannedRound } from '../../core/plan';
import { clampScore } from '../../core/scoring';
import type { RoundResult } from '../../rounds/types';
import { RoundLoader, TeamBadge } from '../shared';
import { gameConfig } from '../../config/game.config';
import { trackConfig } from '../../config/track.config';
import { SkipSectionContext, type SkipSection } from '../../ui/skipSection';

/** How long "✅ That's right!" shows before the "You're done" card. */
const FINISH_BANNER_MS = 1500;

export function PlayerRound({ fb, code, uid, room, round, teamId, timeLeftMs }: {
  fb: Fb; code: string; uid: string; room: Room; round: PlannedRound; teamId: string; timeLeftMs: number;
}) {
  // Teams play at their own pace: the timer, attempt and pause are the team's.
  const s = room.teamState[teamId] ?? { attempt: 0, durationMs: 0, pausedLeftMs: null };
  const { Game, everyonePlays } = round.def;
  const roundId = round.slot.id;
  const sub = room.subs[roundId]?.[teamId];
  const isReporter = room.holders[teamId] === uid;
  const [result, setResult] = useState<RoundResult | null>(null); // finished on this phone
  // Back after a reload, but the score is already in: don't play again.
  // (Everyone-plays: only if it was in when this screen opened, so a
  // teammate's game is not cut off when the reporter finishes first.)
  const doneAtStart = useRef(!!sub?.done);
  const alreadyDone = everyonePlays ? doneAtStart.current && !result : sub?.done && sub.by === uid;

  // Live room for the net's getters (teammates, teams, isReporter).
  const roomRef = useRef(room);
  roomRef.current = room;
  const net = useMemo(
    () => everyonePlays
      ? createRoundNet({ db: fb.db, code, uid, teamId, roundId, attempt: s.attempt, getRoom: () => roomRef.current })
      : undefined,
    [everyonePlays, fb.db, code, uid, teamId, roundId, s.attempt],
  );
  useEffect(() => () => net?.dispose(), [net]);

  const write = (data: Omit<Submission, 'by' | 'at'>) =>
    submitRound(fb.db, code, roundId, teamId, { by: uid, at: Date.now(), ...data });

  // Progress: at most once a second, but the latest value is never lost.
  const lastProgressAt = useRef(0);
  const pendingProgress = useRef<{ progress: number; note?: string } | null>(null);
  const progressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isReporterRef = useRef(isReporter);
  isReporterRef.current = isReporter;
  const doneRef = useRef(false);
  const flushProgress = () => {
    progressTimer.current = null;
    const p = pendingProgress.current;
    pendingProgress.current = null;
    if (!p || doneRef.current || !isReporterRef.current) return;
    lastProgressAt.current = Date.now();
    write({ progress: p.progress, ...(p.note ? { note: p.note.slice(0, 60) } : {}) }).catch(() => {});
  };
  const onProgress = (percent: number, note?: string) => {
    pendingProgress.current = { progress: clampScore(percent), note };
    if (progressTimer.current) return;
    const wait = Math.max(0, 1000 - (Date.now() - lastProgressAt.current));
    progressTimer.current = setTimeout(flushProgress, wait);
  };
  useEffect(() => () => { if (progressTimer.current) clearTimeout(progressTimer.current); }, []);

  // The score must get in, or the whole team waits forever: trim it to what the
  // database rules accept and try again a few times if a write fails.
  const sendResult = (r: RoundResult) => {
    doneRef.current = true;
    const clean = cleanResult(r);
    const attempt = (n: number) => {
      write({ progress: 100, score: clean.score, done: true, ...(clean.detail ? { detail: clean.detail } : {}) })
        .catch((e) => {
          console.warn('Score not saved', e);
          if (n < 5 && isReporterRef.current) setTimeout(() => attempt(n + 1), 1000 * (n + 1));
        });
    };
    attempt(0);
    // Latest + best result per team, kept across replays (for ResultView).
    saveRoundStats(fb.db, code, roundId, teamId, clean).catch((e) => console.warn('Stats not saved', e));
  };
  const onFinish = (result: RoundResult) => {
    const r = { ...result, score: clampScore(result.score) };
    setResult(r);
    finishedAt.current = Date.now();
    if (!everyonePlays || isReporterRef.current) sendResult(r);
  };
  // Everyone-plays: "✅ That's right!" over the game for a moment before the done card.
  const finishedAt = useRef(0);
  const [showDone, setShowDone] = useState(false);
  useEffect(() => {
    if (!result) return;
    const t = setTimeout(() => setShowDone(true), Math.max(0, FINISH_BANNER_MS - (Date.now() - finishedAt.current)));
    return () => clearTimeout(t);
  }, [result]);
  // The score is still not in a while after finishing: say so (and keep retrying above).
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!result || sub?.done) { setSlow(false); return; }
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, [result, sub?.done]);

  // Everyone-plays: if this phone becomes the reporter after it already
  // finished (the old reporter went offline), send its result now.
  useEffect(() => {
    if (everyonePlays && isReporter && result && !sub?.done && !doneRef.current) sendResult(result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [everyonePlays, isReporter, result, sub?.done]);

  // 👑 The leader's "Skip section" (the round says what it does) or "Skip event".
  const [skip, setSkip] = useState<SkipSection | null>(null);
  const t = trackConfig.text;
  const endKey = skipKey(room.teamState[teamId]);
  const canSkip = actingLeader(room, teamId) === uid && !sub?.done && s.pausedLeftMs == null && timeLeftMs > 0;
  const askedEnd = endKey != null && room.go[uid] === endKey;
  const doSkip = () => {
    if (skip) { if (confirm(t.skipSectionConfirm)) skip.run(); return; }
    if (endKey && confirm(t.skipToResultsConfirm)) setGo(fb.db, code, uid, endKey).catch((e) => console.warn('Skip not saved', e));
  };

  const shownScore = everyonePlays ? (sub?.done ? sub.score : result?.score) : (result?.score ?? (alreadyDone ? sub?.score : undefined));

  return (
    <div className="phone-frame">
      <div className="phone-bar round-bar">
        <TeamBadge team={room.teams[teamId]} />
        {shownScore != null && <strong style={{ whiteSpace: 'nowrap' }}>✅ {everyonePlays && !sub?.done ? 'Done' : 'Sent'}: {shownScore}</strong>}
        {!everyonePlays && <PassButton fb={fb} code={code} uid={uid} room={room} teamId={teamId} compact />}
        {canSkip && (
          // Room on the right for the ☰ button (RoundMenu).
          <button className="secondary small" onClick={doSkip} disabled={askedEnd} style={{ minHeight: 48, marginRight: 52, marginLeft: 'auto', padding: '4px 10px', fontSize: 16, whiteSpace: 'nowrap', flex: 'none' }}>
            {askedEnd ? '⏳ …' : skip ? skip.label ?? t.skipSection : t.skipToResults}
          </button>
        )}
      </div>
      <div className="round-stage" style={{ flex: 1 }}>
        {alreadyDone ? (
          <div style={{ display: 'grid', placeItems: 'center', height: '100%', textAlign: 'center', padding: 20 }}>
            <div><div style={{ fontSize: 64 }}>✅</div><h2>Done! {sub?.score} pts</h2><p>Your results are coming up…</p></div>
          </div>
        ) : (
          <SkipSectionContext.Provider value={setSkip}>
          <RoundLoader>
            <Game
              key={`${s.attempt}-${uid}`}
              content={round.def.content}
              seed={`${room.meta.seed}:${roundId}:${s.attempt}`}
              durationMs={s.durationMs}
              timeLeftMs={timeLeftMs}
              paused={s.pausedLeftMs != null}
              untimed={round.untimed}
              muted={!!room.state.soundOff}
              onProgress={onProgress}
              onFinish={onFinish}
              net={net}
            />
          </RoundLoader>
          </SkipSectionContext.Provider>
        )}
        {everyonePlays && result && !alreadyDone && s.pausedLeftMs == null && !showDone && (
          <div className="pop" style={{ position: 'absolute', left: 0, right: 0, top: '30%', zIndex: 45, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
            <div className="card" style={{ fontSize: 30, fontWeight: 900, padding: '16px 28px', textAlign: 'center' }}>{gameConfig.everyonePlaysText.finishBanner}</div>
          </div>
        )}
        {everyonePlays && result && !alreadyDone && s.pausedLeftMs == null && showDone && (
          <SpectateCard round={round} seed={`${room.meta.seed}:${roundId}:${s.attempt}`} progress={sub?.done ? 100 : sub?.progress ?? 0} note={sub?.note} teamDone={!!sub?.done} slow={slow} />
        )}
        {s.pausedLeftMs != null && !alreadyDone && (
          // Covers the game (and blocks taps) while the host has paused.
          <div style={{ position: 'absolute', inset: 0, zIndex: 50, display: 'grid', placeItems: 'center', textAlign: 'center', background: 'rgba(255, 246, 230, 0.88)', padding: 20 }}>
            <div className="card pop" style={{ padding: '20px 28px' }}><div style={{ fontSize: 64 }}>⏸</div><h2 style={{ margin: 0 }}>Paused</h2><p style={{ margin: '6px 0 0' }}>The game goes on in a moment.</p></div>
          </div>
        )}
      </div>
    </div>
  );
}

/** This phone is done, the team is not: watch the team's progress until the round ends. */
function SpectateCard({ round, seed, progress, note, teamDone, slow }: { round: PlannedRound; seed: string; progress: number; note?: string; teamDone: boolean; slow: boolean }) {
  const Teammate = round.def.TeammateView;
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 45, display: 'flex', flexDirection: 'column', background: 'rgba(255, 246, 230, 0.94)' }}>
      <div style={{ textAlign: 'center', padding: 16 }}>
        <div style={{ fontSize: 48 }}>{teamDone ? '🎉' : '✅'}</div>
        <h2 style={{ margin: 0 }}>{teamDone ? "Everyone's done!" : "You're done!"}</h2>
        <p style={{ margin: '4px 0 10px' }}>{teamDone ? 'Results coming up…' : slow ? 'Saving your team\'s score…' : 'Waiting for your team…'}</p>
        <div className="progress" style={{ maxWidth: 420, margin: '0 auto' }}>
          <div style={{ width: `${progress}%` }} />
        </div>
        {note && <div style={{ marginTop: 6, fontWeight: 800 }}>⏳ {note}</div>}
      </div>
      {Teammate && <div className="round-stage" style={{ flex: 1 }}><Teammate content={round.def.content} seed={seed} /></div>}
    </div>
  );
}

/** What the database rules accept: detail ≤ 100, awards ≤ 6 × 60, stats = numbers with short names. */
function cleanResult(r: RoundResult): RoundResult {
  const out: RoundResult = { score: r.score };
  if (r.detail) out.detail = String(r.detail).slice(0, 100);
  const stats = Object.entries(r.stats ?? {}).filter(([k, v]) => k.length <= 40 && /^[^.#$/[\]]+$/.test(k) && Number.isFinite(v));
  if (stats.length) out.stats = Object.fromEntries(stats);
  if (r.awards?.length) out.awards = r.awards.filter((a) => typeof a === 'string' && a).slice(0, 6).map((a) => a.slice(0, 60));
  return out;
}

/** "Pass to next person": for a dead phone or someone who feels shy. */
export function PassButton({ fb, code, uid, room, teamId, compact }: {
  fb: Fb; code: string; uid: string; room: Room; teamId: string; compact?: boolean;
}) {
  const holderId = room.holders[teamId];
  const holderName = room.players[holderId]?.name ?? 'the holder';
  const pending = !!room.passReq[teamId];
  const phase = room.teamState[teamId]?.phase;
  if (!holderId || (phase !== 'intro' && phase !== 'playing')) return null;

  const started = phase === 'playing';
  const pass = () => {
    const who = holderId === uid ? 'You have' : `${holderName} has`;
    if (started && !confirm(`${who} already started. Passing restarts this round for the next person with the time that is left. Pass the phone?`)) return;
    if (!started && !confirm(holderId === uid ? 'Pass the phone to the next person?' : `Pass ${holderName}'s turn to the next person?`)) return;
    requestPass(fb.db, code, teamId, uid).catch(() => {});
  };
  return (
    <button className={compact ? 'secondary small' : 'secondary'} onClick={pass} disabled={pending} style={compact ? undefined : { width: '100%' }}>
      {pending ? 'Passing…' : compact ? '🔄 Pass' : '🔄 Pass to next person'}
    </button>
  );
}
