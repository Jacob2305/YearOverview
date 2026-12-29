// YWC: every player plays on their own phone, at their own pace.
//   Part 1: type the conference theme -> the answer + who.png.
//   Part 2: "4 on a Couch", a memory puzzle: the 👑 leader picks Red or Blue for
//           the whole team, then each player calls names on their own phone
//           until their colour fills the couch. Secret names are never shown:
//           players find them out and remember them.
// When a player is done they spectate the teammates still playing; the round
// ends when every online teammate is done.
//
// Each player saves their progress under `y-<id>` in the team's shared values,
// so a reload carries on. The whole team gets the SAME circle (round seed +
// team id), so teammates can help each other; each player has their own moves.
// Only the Lab page (/dev/round/ywc) can reshuffle.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { Team, YwcContent } from './content';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { useSkipSection } from '../../ui/skipSection';
import { couchCount, makeSetup, minTurns } from './logic/couch';
import {
  circleSeed, colourKey, everyoneDone, finalResult, newerRecord, recordKey, saveRecord, statusOf, teamColour, teamRows, teamScore,
  type PlayerRecord,
} from './logic/round';
import { CouchPlay, TeamPick } from './Couch';
import { ThemeQuestion, ThemeReveal } from './Theme';
import { css, Spectate, TeamList } from './parts';

const SKIP_KEY = 'skip-theme';

export function Game({ content: c, seed, timeLeftMs, paused, untimed, onProgress, onFinish, net: givenNet }: RoundProps<YwcContent>) {
  // Solo (no net): a team of one over an in-memory store, same code path as a real game.
  const net: RoundNet = useMemo(() => givenNet ?? createFakeNet({
    teams: [{ id: 'solo', name: 'Solo', color: '#e8505b', symbol: '●', members: [{ id: 'me', name: 'You', connected: true }] }],
  }).netFor('me'), [givenNet]);
  const me = net.me;

  // The team's circle: the same for every teammate and every reload.
  const setup = useMemo(() => makeSetup(circleSeed(seed, me.teamId), c.couch.namePool.length, c.couch), [seed, me.teamId, c.couch]);

  // Re-draw twice a second (teammates online/offline, the hint timer).
  const [, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 500); return () => clearInterval(t); }, []);

  // ---- the team's saved progress (mine included) ----
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => net.onShared(me.teamId, (s) => { setShared(s); setLoaded(true); }), [net, me.teamId]);
  const [localRec, setLocalRec] = useState<PlayerRecord | null>(null);
  const myRec = newerRecord((shared[recordKey(me.id)] as PlayerRecord | undefined) ?? null, localRec);
  const rows = teamRows(myRec ? { ...shared, [recordKey(me.id)]: myRec } : shared, net.teammates, c);
  const status = statusOf(myRec);
  const timeUp = timeLeftMs <= 0;
  const allDone = loaded && everyoneDone(rows);

  /** Save a change to my record (here at once, and for the team). */
  const save = (change: Partial<PlayerRecord>) => {
    const next = saveRecord(myRec, me.name, change);
    setLocalRec(next);
    net.updateShared<PlayerRecord>(recordKey(me.id), (cur) => (cur && cur.v >= next.v ? saveRecord(cur, me.name, change) : next)).catch(() => {});
  };

  // ---- the team's colour: only the 👑 leader picks it ----
  const colour = teamColour(shared);
  const isLeader = net.leaderId === me.id;
  const leaderName = net.teammates.find((m) => m.id === net.leaderId)?.name ?? '?';
  const startCouch = (t: Team) => {
    const s = setup.start;
    save({ t, seats: s.seats, names: s.names, turns: 0, cc: couchCount(s, setup.teams, t, c.couch.couchSize),
      min: minTurns(s, setup.teams, t, c.couch.couchSize) });
  };
  const pickColour = (t: Team) => {
    if (!isLeader || colour) return;
    net.setOnce(colourKey, t).then((first) => { if (first) startCouch(t); }).catch(() => {});
  };

  // The leader's skip of the theme question: a team flag; every phone still on it shows the answer.
  useSkipSection(!timeUp && rows.some((r) => r.connected && r.status === 'theme'), () => { net.setOnce(SKIP_KEY, true).catch(() => {}); });
  useEffect(() => { if (loaded && shared[SKIP_KEY] && status === 'theme') save({ s1: 2 }); });

  // Local screen steps (a reload shows the answer screen again, which is fine).
  const [continued, setContinued] = useState(false); // tapped Continue on the answer screen
  const [winSeen, setWinSeen] = useState(false); // tapped ➜ on the win screen

  // ---- progress (reporter only, ≤ 1/s) and the end (every phone, once; the core keeps the reporter's) ----
  const isReporter = givenNet ? net.isReporter : true;
  const doneCount = rows.filter((r) => r.status === 'done').length;
  const lastProgress = useRef({ at: 0, key: '' });
  useEffect(() => {
    if (!isReporter || !loaded) return;
    const score = teamScore(rows);
    const key = `${score}|${doneCount}|${rows.length}`;
    const now = Date.now();
    if (key === lastProgress.current.key || now - lastProgress.current.at < 1000) return;
    lastProgress.current = { at: now, key };
    onProgress?.(score, `${doneCount}/${rows.length} done`);
  });
  const { finish } = useFinishOnce(onFinish);
  useEffect(() => {
    if (loaded && (timeUp || allDone)) finish(finalResult(rows));
  });

  // ---- screens ----
  let body;
  if (!loaded) {
    body = <div style={{ margin: 'auto', fontSize: 20, fontWeight: 900 }}>…</div>;
  } else if (!timeUp && status === 'theme') {
    body = <ThemeQuestion c={c} elapsedMs={net.roundElapsedMs()} disabled={paused} onSolved={(help) => save({ s1: help })} />;
  } else if (!timeUp && status === 'team' && !continued) {
    body = <ThemeReveal c={c} help={myRec!.s1} onContinue={() => setContinued(true)} />;
  } else if (!timeUp && status === 'team') {
    body = <TeamPick c={c} colour={colour} isLeader={isLeader} leaderName={leaderName} onPick={pickColour}
      onStart={() => colour && startCouch(colour)} />;
  } else if (!timeUp && (status === 'couch' || (status === 'done' && myRec?.won && !winSeen && !allDone))) {
    body = <CouchPlay c={c} setup={setup} rec={myRec!} paused={paused} onSave={save} onDone={() => setWinSeen(true)} />;
  } else {
    // Done (or time up): watch the teammates still playing.
    const mine = rows.find((r) => r.id === me.id);
    const title = timeUp ? c.text.timeUp : allDone ? c.text.everyoneDone : `${c.text.waiting} (${doneCount}/${rows.length} done)`;
    body = (
      <div className="ywc-scroll">
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 44 }} aria-hidden>{myRec?.won ? '🛋️🎉' : '🛋️'}</div>
          <h2 style={{ margin: 0 }}>{title}</h2>
          {myRec?.won ? (
            <div>{c.text.turns}: <strong>{myRec.turns}</strong> · {c.text.minTurns}: {myRec.min}</div>
          ) : null}
          <div style={{ fontSize: 20 }}>{c.text.yourScore}: <strong>{mine?.score ?? 0}</strong> / 100</div>
        </div>
        {!allDone && !timeUp && <Spectate c={c} rows={rows} meId={me.id} teams={setup.teams} />}
        <TeamList c={c} rows={rows} meId={me.id} />
      </div>
    );
  }

  const secs = Math.max(0, Math.ceil(timeLeftMs / 1000));
  return (
    <div className="ywc-root">
      <style>{css}</style>
      <div className="ywc-top">
        <span>❄️ YWC</span>
        {!untimed && !timeUp && secs <= 60 && <span aria-label="time left">⏱ {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</span>}
        <span>✅ {doneCount}/{rows.length}</span>
      </div>
      {body}
    </div>
  );
}
