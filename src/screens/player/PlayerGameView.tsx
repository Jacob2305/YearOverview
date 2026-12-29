// What a joined player sees. Teams move at their own pace, so this follows
// the player's TEAM (teamState/{teamId}), not one global round:
//   lobby -> trail (main menu); trail -> browse the stops, the leader starts the next one;
//   intro -> instructions + "I'm ready" (everyone), then the leader's "Start!"; playing -> the minigame;
//   results -> score + the leader's "Back to the map"; done -> trail all ✓ + "waiting for the other teams";
//   end -> final scores + the Year Overview.
import { useEffect, useState } from 'react';
import { gameConfig } from '../../config/game.config';
import { trackConfig } from '../../config/track.config';
import {
  actingLeader, backKey, isPersonal, replayKey, roundSeed, scoredStops, setGo, setReady, stepKey, teamLeader, teamOf, teamRoundResults, teamTaps, timeLeftMs,
  type Fb, type Room,
} from '../../core/room';
import { preloadRound } from '../../core/preload';
import type { PlannedRound } from '../../core/plan';
import { useServerNow } from '../../core/timer';
import { Center, Countdown, crown, FinalScores, TeamBadge, teamRecap, useTotals } from '../shared';
import { PhoneTrack, SEASON } from '../Track';
import { OverviewRecap } from '../Overview';
import { PlayerRound, PassButton } from './PlayerRound';
import { TeamPicker } from './TeamPicker';
import { RoundMenu } from './RoundMenu';

export function PlayerGameView({ fb, code, uid, room, plan, onLeave, onSpectate }: {
  fb: Fb; code: string; uid: string; room: Room; plan: PlannedRound[]; onLeave: () => void; onSpectate: () => void;
}) {
  const now = useServerNow(fb.db);
  const global = room.state.phase;
  const teamId = teamOf(room, uid);
  const team = teamId ? room.teams[teamId] : undefined;
  const ts = teamId ? room.teamState[teamId] : undefined;
  const me = room.players[uid];
  const r = ts && ts.phase !== 'done' ? plan[ts.roundIndex] : undefined;

  // This phone has an older copy of the game than the host (a different list of stops):
  // load the newest version once. The ?v= makes the browser skip its cached page.
  const outdated = !!ts && ts.phase !== 'done' && !!ts.roundId && r?.slot.id !== ts.roundId;
  useEffect(() => {
    if (!outdated) return;
    const key = 'reloaded-for-' + ts?.roundId;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    const url = new URL(window.location.href);
    url.searchParams.set('v', String(Date.now()));
    window.location.replace(url.toString());
  }, [outdated, ts?.roundId]);
  const holderId = teamId ? room.holders[teamId] : undefined;
  const holderName = holderId ? room.players[holderId]?.name : undefined;
  const isHolder = holderId === uid;
  const left = timeLeftMs(ts, now);
  const paused = ts?.pausedLeftMs != null;
  const { totals, ranked } = useTotals(room, plan);
  const everyonePlays = !!r?.def.everyonePlays;
  const inGame = global === 'game';
  const leaderId = teamId ? actingLeader(room, teamId) : null;
  const isLeader = leaderId === uid;
  const leaderName = leaderId ? room.players[leaderId]?.name : undefined;
  const officialLeader = teamId ? teamLeader(room, teamId) : null;

  // Download the next round's code early, then tell the host this phone is ready.
  const nextRound = global === 'lobby' ? plan[0]
    : !inGame || !ts ? undefined
    : ts.phase === 'trail' || ts.phase === 'intro' ? r
    : ts.phase === 'results' ? plan[ts.returnTo ?? ts.roundIndex + 1] // after a replay: back to the real next stop
    : undefined;
  const readyFor = room.ready[uid];
  const [loadFailed, setLoadFailed] = useState(false);
  const [showTrail, setShowTrail] = useState(false); // end screen: looking at the trail to replay a stop
  useEffect(() => { if (global !== 'end') setShowTrail(false); }, [global]);
  // The team finished every stop: anyone on it can open the Year Overview from the roadmap.
  const [showOverview, setShowOverview] = useState(false);
  // Personal room (a player's own, from /play): every stop is open; done = has a score.
  const personal = isPersonal(room);
  const scored = personal && teamId ? scoredStops(room, plan, teamId) : undefined;
  const yearDone = ts?.phase === 'done' || (global === 'end' && showTrail)
    || (personal && !!teamId); // personal rooms: the full overview is always open
  useEffect(() => { if (!yearDone) setShowOverview(false); }, [yearDone]);
  const overviewButton = <button className="secondary big" onClick={() => setShowOverview(true)}>{trackConfig.text.openOverview}</button>;
  // Welcome pop-up ("2026 is over!") before the first stop (Tang Yuan) opens. Shown each time
  // this phone reaches the trail at stop 1 while the first stop has no score yet (not remembered
  // across reloads, so a reset room or a re-join always gets it again).
  const [welcomeSeen, setWelcomeSeen] = useState(false);
  const firstStopPlayed = !!teamId && !!plan[0] && !!room.subs[plan[0].slot.id]?.[teamId]?.done;
  const showWelcome = inGame && ts?.phase === 'trail' && ts.roundIndex === 0 && !firstStopPlayed && !welcomeSeen;
  const closeWelcome = () => setWelcomeSeen(true);
  // Personal rooms: the stop pop-up opens by itself only on the first arrival (after the welcome).
  // Once the team has left the trail (played or left a stop), coming back shows just the roadmap.
  const [leftTrailOnce, setLeftTrailOnce] = useState(false);
  useEffect(() => { if (ts && ts.phase !== 'trail') setLeftTrailOnce(true); }, [ts?.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!nextRound || readyFor === nextRound.slot.id) return;
    let cancelled = false;
    setLoadFailed(false);
    preloadRound(nextRound.def)
      .then(() => { if (!cancelled) return setReady(fb.db, code, uid, nextRound.slot.id); })
      .catch((e) => { console.warn('Preload failed', e); if (!cancelled) setLoadFailed(true); });
    return () => { cancelled = true; };
  }, [nextRound, readyFor, fb.db, code, uid]);

  // The holder's minigame takes over the whole screen (everyone's, in
  // everyone-plays rounds).
  if (outdated) {
    return (
      <div className="page" style={{ minHeight: '100dvh', display: 'grid', alignContent: 'center', gap: 16, textAlign: 'center' }}>
        <h2>🔄 The game was updated</h2>
        <p>This phone has an older version. Tap below to load the new one.</p>
        <button className="big" onClick={() => { const u = new URL(window.location.href); u.searchParams.set('v', String(Date.now())); window.location.replace(u.toString()); }}>Reload</button>
      </div>
    );
  }
  if (inGame && ts?.phase === 'playing' && r && teamId && (isHolder || everyonePlays)) {
    return (
      <>
        <PlayerRound fb={fb} code={code} uid={uid} room={room} round={r} teamId={teamId} timeLeftMs={left} />
        <RoundMenu fb={fb} code={code} uid={uid} room={room} teamId={teamId} onLeave={onLeave} onSpectate={onSpectate} />
      </>
    );
  }

  const recap = (roundId: string) => (teamId ? teamRecap(room, teamId, roundId) : {});
  const rank = ranked.find((x) => x.teamId === teamId)?.rank;

  // Taps: "Start" (trail, the acting leader), "I'm ready" (every connected teammate; the
  // leader's tap is "Start!" once everyone else is ready), "Back to the map" (results, the leader).
  const key = stepKey(ts);
  const tapped = key != null && room.go[uid] === key;
  const taps = teamId ? teamTaps(room, teamId) : null;
  const downloaded = !r || room.ready[uid] === r.slot.id || loadFailed;
  const tap = () => { if (key) setGo(fb.db, code, uid, key).catch((e) => console.warn('Tap not saved', e)); };

  const startButton = (
    <button className="big" onClick={tap} disabled={tapped}>
      {tapped ? '⏳ Starting…' : `${trackConfig.text.startStop} ${r?.slot.stop ?? ''}`}
    </button>
  );
  const waitingForLeader = (
    <div className="card wait-card">
      {leaderName
        ? <>{trackConfig.text.waitingLeader} {leaderName} to start the next stop</>
        : 'Waiting for the host to start the next stop'}
    </div>
  );
  // A stop the team already did can be played again (the leader starts it; the better score counts).
  const replay = (index: number) => {
    const id = plan[index]?.slot.id;
    if (!id || !teamId) return null;
    const key = replayKey(room, teamId, id);
    const asked = room.go[uid] === key;
    return isLeader
      ? <div style={{ display: 'grid', gap: 4 }}>
          <button className="secondary big" disabled={asked} onClick={() => setGo(fb.db, code, uid, key).catch((e) => console.warn('Tap not saved', e))}>
            {asked ? '⏳ Starting…' : `${trackConfig.text.replayButton} ${plan[index].slot.stop}`}
          </button>
          <span className="muted" style={{ fontSize: 16, textAlign: 'center' }}>{trackConfig.text.replayNote}</span>
        </div>
      : <div className="muted" style={{ fontSize: 16 }}>{trackConfig.text.replayWaiting} {leaderName ?? 'the leader'} {trackConfig.text.replayWaitingEnd}</div>;
  };
  // Personal room: start any open stop from its pop-up (the leader), others wait.
  const startOther = (index: number) => {
    const id = plan[index]?.slot.id;
    if (!id || !teamId) return null;
    const key = replayKey(room, teamId, id);
    const asked = room.go[uid] === key;
    return isLeader
      ? <button className="big" disabled={asked} onClick={() => setGo(fb.db, code, uid, key).catch((e) => console.warn('Tap not saved', e))}>
          {asked ? '⏳ Starting…' : `${trackConfig.text.startStop} ${plan[index].slot.stop}`}
        </button>
      : <div className="card wait-card">{trackConfig.text.waitingLeader} {leaderName ?? 'the leader'} to start it</div>;
  };
  const personalCard = personal && (
    <div className="card" style={{ display: 'grid', gap: 4, background: '#fff8d6' }}>
      <strong style={{ fontSize: 18 }}>{trackConfig.text.personalRoom} <span style={{ fontSize: 24, letterSpacing: 3 }}>{code}</span></strong>
      <span style={{ fontSize: 16 }}>{trackConfig.text.personalJoin} {window.location.host}/play</span>
      <span className="muted" style={{ fontSize: 16 }}>{trackConfig.text.personalOpen}</span>
      <button className="secondary" onClick={onSpectate} style={{ minHeight: 48 }}>{trackConfig.text.spectateInstead}</button>
      <span className="muted" style={{ fontSize: 16 }}>{trackConfig.text.spectateNote}</span>
    </div>
  );
  const leaderLine = officialLeader && (
    <div style={{ fontSize: 16 }}>
      👑 Leader: <strong>{room.players[officialLeader]?.name}</strong>
      {leaderId && leaderId !== officialLeader && <span className="muted"> (offline: {room.players[leaderId]?.name} leads for now)</span>}
    </div>
  );

  let body: React.ReactNode;
  let action: React.ReactNode = null; // big button stuck to the bottom of the screen

  if (global === 'lobby') {
    // Pick your own team (join one or make a new one); the host can still move people.
    body = <TeamPicker fb={fb} code={code} uid={uid} room={room} />;
  } else if (!teamId && global !== 'end') {
    body = <Center><div style={{ fontSize: 64 }}>🚐</div><h2>You're in, {me?.name}!</h2><p>The host is putting you on a team…</p></Center>;
  } else if (yearDone && showOverview) {
    // The Year Overview, opened from the roadmap; the way back stays at the bottom of the screen.
    body = <div className="phone-col" style={{ padding: 12 }}><OverviewRecap room={room} plan={plan} /></div>;
    action = <button className="big" onClick={() => setShowOverview(false)}>{trackConfig.text.backToRoadmap}</button>;
  } else if (global === 'end' && showTrail && teamId) {
    // Back on the trail after the end: look at the stops, the leader can play one again.
    body = (
      <PhoneTrack
        plan={plan} ts={ts} team={team} recap={recap} replay={replay}
        header={
          <div className="card" style={{ display: 'grid', gap: 8 }}>
            <strong style={{ fontSize: 20 }}>🗺️ Your team's 2026 trail</strong>
            <span>{isLeader ? 'Tap a stop to play it again.' : `Tap a stop to look at it. 👑 ${leaderName ?? 'Your leader'} can start a replay.`}</span>
            {leaderLine}
          </div>
        }
      />
    );
    action = (
      <div style={{ display: 'grid', gap: 8 }}>
        {overviewButton}
        <button className="secondary big" onClick={() => setShowTrail(false)}>🏆 Back to the final scores</button>
      </div>
    );
  } else if (global === 'end') {
    body = (
      <div className="phone-col" style={{ padding: 12, display: 'grid', gap: 14 }}>
        <h2 style={{ margin: '4px 0 0', textAlign: 'center' }}>🏆 Final scores</h2>
        {teamId && (
          <div style={{ textAlign: 'center', display: 'grid', gap: 6, justifyItems: 'center' }}>
            <TeamBadge team={team} big />
            <div style={{ fontSize: 22, fontWeight: 900 }}>#{rank} · {totals[teamId]} pts</div>
          </div>
        )}
        <FinalScores room={room} plan={plan} highlight={teamId} />
        <OverviewRecap room={room} plan={plan} />
        {teamId && <button className="big" onClick={() => setShowTrail(true)}>🗺️ Back to roadmap - replay games</button>}
        <button className="secondary" onClick={onLeave} style={{ marginBottom: 8 }}>Leave game</button>
      </div>
    );
  } else if (!ts) {
    body = <Center><p style={{ margin: 0 }}>Getting your team ready…</p></Center>;
  } else if (ts.phase === 'trail' && r) {
    body = (
      <>
        <PhoneTrack
          plan={plan} ts={ts} team={team} recap={recap} autoOpen={!showWelcome && !(personal && leftTrailOnce)}
          current={isLeader ? startButton : waitingForLeader} replay={replay}
          scored={scored} startOther={personal ? startOther : undefined}
          header={
            <div style={{ display: 'grid', gap: 10 }}>
              {personalCard}
              <div className="card" style={{ display: 'grid', gap: 4 }}>
                <strong style={{ fontSize: 20 }}>🗺️ Your team's 2026 trail</strong>
                <span>{personal ? 'Every stop is open: tap one to play it. Suggested next:' : 'Tap any stop to look at it. Next up:'} <strong>{r.slot.stop}</strong>.</span>
                {leaderLine}
              </div>
            </div>
          }
        />
        {showWelcome && <WelcomePopup onNext={closeWelcome} />}
      </>
    );
    action = showWelcome ? null : yearDone
      ? <div style={{ display: 'grid', gap: 8 }}>{overviewButton}{isLeader ? startButton : waitingForLeader}</div>
      : isLeader ? startButton : waitingForLeader;
  } else if (ts.phase === 'done') {
    // The trail scrolls to the finish, so the "all done" card sits in the bottom bar.
    body = <PhoneTrack plan={plan} ts={ts} team={team} recap={recap} replay={replay} scored={scored} header={personalCard || undefined} />;
    action = (
      <div className="pop" style={{ display: 'grid', gap: 2, textAlign: 'center' }}>
        <div style={{ fontSize: 20, fontWeight: 900 }}>{trackConfig.text.teamDone}</div>
        <div>Total <strong>{totals[teamId!]}</strong> pts · Rank <strong>#{rank}</strong> so far</div>
        <div className="muted" style={{ fontSize: 16 }}>{trackConfig.text.waitingOthers}</div>
        {overviewButton}
      </div>
    );
  } else if (ts.phase === 'intro' && r) {
    body = (
      <div className="phone-col" style={{ padding: 12 }}>
        <div className="card pop" style={{ display: 'grid', gap: 12 }}>
          <StopLine plan={plan} round={r} index={ts.roundIndex} />
          <h2 style={{ margin: 0 }}>{r.def.title}</h2>
          <p style={{ fontSize: 20, margin: 0 }}>{r.def.instructions}</p>
          {everyonePlays
            ? <div className="callout">📱 {gameConfig.everyonePlaysText.phoneIntro}<div className="callout-sub">{gameConfig.everyonePlaysText.phoneIntroSub}</div></div>
            : isHolder
            ? <div className="callout">📱 You're holding the phone this round!<div className="callout-sub">Get your team huddled around you.</div></div>
            : <div className="callout">🫂 Huddle around {holderName ?? 'your teammate'}!</div>}
          {taps && <TapList room={room} teamId={teamId!} tappedIds={taps.tappedIds} />}
          {!everyonePlays && <PassButton fb={fb} code={code} uid={uid} room={room} teamId={teamId!} />}
          {isLeader && (
            <button className="secondary small" style={{ minHeight: 48, justifySelf: 'center' }}
              onClick={() => { const k = backKey(ts); if (k && confirm(trackConfig.text.backToRoadmapConfirm)) setGo(fb.db, code, uid, k).catch((e) => console.warn('Tap not saved', e)); }}>
              {trackConfig.text.backToRoadmapStop}
            </button>
          )}
        </div>
      </div>
    );
    if (isLeader) {
      const othersWaiting = taps?.othersWaitingFor ?? [];
      action = tapped
        ? <div className="card wait-card done">✅ Starting…</div>
        : <button className="big" onClick={tap} disabled={!downloaded || !taps?.othersReady} style={{ fontSize: 26 }}>
            {!downloaded ? trackConfig.text.readyDownloading
              : taps?.othersReady ? trackConfig.text.leaderGoButton
              : `${trackConfig.text.leaderGoWaiting} ${othersWaiting.join(', ')} to be ready…`}
          </button>;
    } else {
      action = tapped
        ? <div className="card wait-card done">✅ Ready! {taps?.othersReady ? `${trackConfig.text.waitingLeaderGo} ${leaderName ?? 'the leader'} to start` : waitingLine(taps?.othersWaitingFor ?? [])}</div>
        : <button className="big" onClick={tap} disabled={!downloaded} style={{ fontSize: 26 }}>
            {downloaded ? trackConfig.text.readyButton : trackConfig.text.readyDownloading}
          </button>;
    }
  } else if (ts.phase === 'playing' && r) {
    // Not holding the phone this round: huddle around the holder.
    const Teammate = r.def.TeammateView;
    body = (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div style={{ textAlign: 'center', padding: 12 }}>
          <div className="eyebrow">Stop {ts.roundIndex + 1} of {plan.length}</div>
          <h2 style={{ margin: '4px 0' }}>{r.def.title}</h2>
          {!r.untimed && <Countdown ms={left} paused={paused} size={32} />}
        </div>
        {Teammate
          ? <div className="round-stage" style={{ flex: 1 }}><Teammate content={r.def.content} seed={roundSeed(room, teamId!)} /></div>
          : <Center><div style={{ fontSize: 72 }}>🫂</div><h2>Huddle around {holderName ?? 'your teammate'}!</h2><p>Help them out!</p></Center>}
        <div style={{ padding: 12 }}><PassButton fb={fb} code={code} uid={uid} room={room} teamId={teamId!} /></div>
      </div>
    );
  } else if (ts.phase === 'results' && r) {
    const sub = room.subs[r.slot.id]?.[teamId!];
    const keptScore = room.kept[teamId!]?.[r.slot.id]?.score;
    const ResultView = r.def.ResultView;
    body = (
      <div className="phone-col" style={{ padding: 12 }}>
        <div className="card pop" style={{ display: 'grid', gap: 10, justifyItems: 'center', textAlign: 'center' }}>
          <StopLine plan={plan} round={r} index={ts.roundIndex} />
          <h2 style={{ margin: 0 }}>{r.def.title}</h2>
          {ts.skipped
            ? <p style={{ margin: 0 }}>Round skipped.</p>
            : <div className="score-burst pop">+{sub?.score ?? 0} pts</div>}
          {sub?.detail && !ts.skipped && <div className="muted">{sub.detail}</div>}
          {ts.returnTo != null && keptScore != null && <div style={{ fontWeight: 800 }}>{trackConfig.text.replayKept} {Math.max(keptScore, sub?.score ?? 0)} pts</div>}
          {ResultView && !ts.skipped && <div className="card" style={{ width: '100%', boxShadow: 'none' }}><ResultView content={r.def.content} seed={roundSeed(room, teamId!)} results={teamRoundResults(room, r.slot.id)} /></div>}
          <div>Team total: <strong>{totals[teamId!]}</strong> · Rank <strong>#{rank}</strong> so far</div>
        </div>
      </div>
    );
    action = isLeader
      ? <button className="big" onClick={tap} disabled={tapped} style={{ fontSize: 26 }}>{tapped ? '⏳ Going…' : trackConfig.text.backToMapButton}</button>
      : <div className="card wait-card">{trackConfig.text.waitingLeaderMap} {leaderName ?? 'the leader'} to go back to the map</div>;
  }

  return (
    <div className="phone-frame">
      <div className="phone-bar">
        <span className="me">{crown(room, teamId, uid)}{me?.name}</span>
        <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
          <TeamBadge team={team} />
          <button className="secondary small" onClick={onLeave} style={{ minHeight: 48, padding: '4px 10px', fontSize: 16, whiteSpace: 'nowrap' }}>{trackConfig.text.leaveButton}</button>
        </span>
      </div>
      {room.state.paused && inGame && (
        <div className="phone-banner">{trackConfig.text.pausedAll}</div>
      )}
      {/* A new key per screen, so each screen starts scrolled to the top. */}
      <div key={`${global}:${ts?.phase}:${showOverview}`} data-scroll style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', position: 'relative' }}>{body}</div>
      {action && <div className="phone-action"><div className="phone-col">{action}</div></div>}
    </div>
  );
}

/** "2026 is over!" pop-up, shown before the first stop's pop-up. Looks like the stop pop-up (bottom sheet). */
function WelcomePopup({ onNext }: { onNext: () => void }) {
  const t = trackConfig.text;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: '#0006', display: 'flex', alignItems: 'flex-end' }}>
      <div
        role="dialog"
        aria-label={t.welcomeTitle}
        className="pop"
        style={{
          width: '100%', maxWidth: 560, margin: '0 auto', maxHeight: '85dvh', overflowY: 'auto',
          background: '#fff', border: '3px solid var(--ink)', borderBottom: 'none', borderTop: '8px solid var(--lemon)',
          borderRadius: '24px 24px 0 0', boxShadow: '0 -2px 28px #0005',
          padding: '20px calc(14px + var(--safe-right)) calc(14px + var(--safe-bottom)) calc(14px + var(--safe-left))',
          display: 'grid', gap: 12, textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 64, lineHeight: 1 }}>{t.welcomeEmoji}</div>
        <div style={{ fontSize: 28, fontWeight: 900, lineHeight: 1.15 }}>{t.welcomeTitle}</div>
        <p style={{ fontSize: 20, margin: 0 }}>{t.welcomeLine}</p>
        <button className="big" onClick={onNext} autoFocus style={{ fontSize: 24 }}>{t.welcomeNext}</button>
      </div>
    </div>
  );
}

function waitingLine(names: string[]): string {
  if (!names.length) return 'Starting…';
  return `${trackConfig.text.readyWaiting} ${names.join(', ')}…`;
}

/** "🏮 FEB · Stop 2 of 14 · ↪ Side stop" above a round's title. */
function StopLine({ plan, round, index }: { plan: PlannedRound[]; round: PlannedRound; index: number }) {
  const month = trackConfig.months[round.slot.id] ?? '';
  const season = SEASON[month];
  return (
    <div className="row" style={{ gap: 8 }}>
      {season && <span className="month-pill" style={{ background: season.pill }}>{season.icon} {month.toUpperCase()}</span>}
      <span className="eyebrow">Stop {index + 1} of {plan.length}{round.slot.side ? ' · ↪ Side stop' : ''}</span>
    </div>
  );
}

/** Teammates with ✅ (tapped) or ⏳ (not yet). Offline teammates are not waited for. */
function TapList({ room, teamId, tappedIds }: { room: Room; teamId: string; tappedIds: string[] }) {
  const members = Object.entries(room.assign).filter(([, t]) => t === teamId).map(([id]) => id);
  return (
    <div className="row" style={{ gap: 6, justifyContent: 'center' }} aria-label="Who is ready">
      {members.map((id) => {
        const p = room.players[id];
        if (!p) return null;
        const offline = p.connected === false;
        const ok = tappedIds.includes(id);
        return (
          <span key={id} className="pill" style={{ background: ok ? 'var(--mint)' : '#fff', color: ok ? '#fff' : 'var(--ink)', opacity: offline ? 0.5 : 1 }}>
            {offline ? '📵' : ok ? '✅' : '⏳'} {crown(room, teamId, id)}{p.name}
          </span>
        );
      })}
    </div>
  );
}
