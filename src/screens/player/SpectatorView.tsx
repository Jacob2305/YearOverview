// Just watching. During an event: a live copy of one player's screen. On the
// roadmap: my own roadmap to browse freely, until their team starts an event.
// A row of names at the top picks whose screen.
// Spectators are not players: no team, no taps, nobody waits for them.
import { useEffect, useRef, useState } from 'react';
import { trackConfig } from '../../config/track.config';
import type { PlannedRound } from '../../core/plan';
import { actingLeader, activeTeamIds, isPersonal, membersOfTeam, scoredStops, setWatching, type Fb, type Room } from '../../core/room';
import { watchScreen, type LiveScreen } from '../../core/screen/share';
import { copyStyles, FRAME_DOC, showScreen } from '../../core/screen/show';
import { OverviewRecap } from '../Overview';
import { FinalScores, TeamBadge, teamRecap } from '../shared';
import { PhoneTrack } from '../Track';

export function SpectatorView({ fb, code, uid, room, plan, onPlay, onLeave }: {
  fb: Fb; code: string; uid: string; room: Room; plan: PlannedRound[]; onPlay: () => void; onLeave: () => void;
}) {
  const t = trackConfig.text;
  const teams = activeTeamIds(room);
  const teamed = teams.flatMap((id) => membersOfTeam(room, id).map((m) => ({ ...m, teamId: id })));
  // In the lobby some players may have no team yet: list them too.
  const players = [
    ...teamed,
    ...Object.entries(room.players).filter(([id]) => !teamed.some((m) => m.id === id))
      .map(([id, p]) => ({ id, name: p.name, connected: p.connected !== false, teamId: null })),
  ];

  // My pick, while they are online; otherwise the leader of the first team, or anyone.
  const [pick, setPick] = useState<string | null>(null);
  const online = players.filter((p) => p.connected);
  const target = online.find((p) => p.id === pick)
    ?? online.find((p) => p.id === room.spectators[uid]?.watching)
    ?? online.find((p) => teams.some((id) => actingLeader(room, id) === p.id))
    ?? online[0] ?? null;
  const targetId = target?.id ?? null;
  // Only pulled in during an event (instructions, game, results). On the roadmap I'm free.
  const ts = target?.teamId ? room.teamState[target.teamId] : undefined;
  const teamInEvent = (teamId: string | null) => {
    const phase = teamId ? room.teamState[teamId]?.phase : undefined;
    return room.state.phase === 'game' && (phase === 'intro' || phase === 'playing' || phase === 'results');
  };
  const inEvent = teamInEvent(target?.teamId ?? null);
  // ◀ ▶ (or a swipe) goes round everyone who is online and in an event right now.
  const around = online.filter((p) => teamInEvent(p.teamId));
  const turn = (step: 1 | -1) => {
    const at = around.findIndex((p) => p.id === targetId);
    if (around.length > 1) setPick(around[(at + step + around.length) % around.length].id);
  };
  const swipeX = useRef<number | null>(null);
  const watching = inEvent ? targetId : null; // null = that phone stops sending
  const connected = room.spectators[uid]?.connected; // written again after a reconnect
  useEffect(() => {
    setWatching(fb.db, code, uid, watching).catch((e) => console.warn('Watching not saved', e));
  }, [fb.db, code, uid, watching, connected]);

  return (
    <div className="phone-frame">
      <div className="phone-bar">
        <span className="me">{t.spectateMe}</span>
        <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
          <button className="small" onClick={onPlay} style={{ minHeight: 48, padding: '4px 10px', fontSize: 16, whiteSpace: 'nowrap' }}>{t.spectatePlay}</button>
          <button className="secondary small" onClick={onLeave} style={{ minHeight: 48, padding: '4px 10px', fontSize: 16, whiteSpace: 'nowrap' }}>{t.leaveButton}</button>
        </span>
      </div>
      {players.length > 0 && (
        <div role="group" aria-label={t.spectatePick} style={{ display: 'flex', gap: 8, alignItems: 'center', overflowX: 'auto', padding: '6px 10px', flex: 'none' }}>
          <strong style={{ whiteSpace: 'nowrap', fontSize: 16 }}>{t.spectatePick}</strong>
          {players.map((p) => (
            <button
              key={p.id} className={p.id === targetId ? '' : 'secondary'} aria-pressed={p.id === targetId} disabled={!p.connected}
              onClick={() => setPick(p.id)} style={{ minHeight: 48, padding: '4px 12px', fontSize: 16, whiteSpace: 'nowrap', flex: 'none' }}
            >
              {p.id === targetId ? '👀 ' : ''}{!p.connected ? '📵 ' : ''}{teams.length > 1 && p.teamId ? `${room.teams[p.teamId].symbol} ` : ''}{p.name}
            </button>
          ))}
        </div>
      )}
      {target && inEvent ? (
        <>
          <div className="row" style={{ justifyContent: 'space-between', gap: 8, padding: '0 10px 6px', flex: 'none', flexWrap: 'nowrap' }}>
            <button aria-label={t.spectatePrev} onClick={() => turn(-1)} disabled={around.length < 2} style={{ minWidth: 60, minHeight: 48, padding: 0, fontSize: 22, flex: 'none' }}>◀</button>
            <div style={{ minWidth: 0, textAlign: 'center', fontSize: 18, overflowWrap: 'anywhere' }}>
              <strong>{t.spectateTitle} {target.name}</strong>
              {target.teamId && teams.length > 1 && <> <TeamBadge team={room.teams[target.teamId]} /></>}
              <div style={{ fontSize: 16 }}>{plan[ts!.roundIndex]?.slot.stop}{around.length > 1 && ` · ${around.findIndex((p) => p.id === targetId) + 1}/${around.length}`}</div>
            </div>
            <button aria-label={t.spectateNext} onClick={() => turn(1)} disabled={around.length < 2} style={{ minWidth: 60, minHeight: 48, padding: 0, fontSize: 22, flex: 'none' }}>▶</button>
          </div>
          <div
            style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', touchAction: 'pan-y' }}
            onPointerDown={(e) => { swipeX.current = e.clientX; }}
            onPointerUp={(e) => {
              const dx = swipeX.current == null ? 0 : e.clientX - swipeX.current;
              swipeX.current = null;
              if (Math.abs(dx) > 50) turn(dx < 0 ? 1 : -1);
            }}
            onPointerCancel={() => { swipeX.current = null; }}
          >
            <Mirror key={target.id} fb={fb} code={code} uid={target.id} name={target.name} />
          </div>
        </>
      ) : (
        <FreeRoadmap room={room} plan={plan} code={code} teamId={target?.teamId ?? Object.keys(room.teams)[0] ?? null} name={target?.name ?? null} isMaker={isPersonal(room) && room.meta.hostUid === uid} />
      )}
    </div>
  );
}

/** Between events: my own roadmap. Browse the stops, photos and scores; the next event pulls me in. */
function FreeRoadmap({ room, plan, code, teamId, name, isMaker }: {
  room: Room; plan: PlannedRound[]; code: string; teamId: string | null; name: string | null; isMaker: boolean;
}) {
  const t = trackConfig.text;
  const [overview, setOverview] = useState(false);
  const ts = teamId ? room.teamState[teamId] : undefined;
  const ended = room.state.phase === 'end';
  const personal = isPersonal(room);
  // Same rule as for players: the full overview opens once the year is done (always in personal rooms).
  const canOverview = personal || ended || ts?.phase === 'done';
  const wait = <div className="card wait-card">{name ? `${t.spectateFree} ${name} ${t.spectateFreeEnd}` : t.spectateNobody}</div>;

  let body: React.ReactNode;
  if (canOverview && overview) {
    body = <div className="phone-col" style={{ padding: 12 }}><OverviewRecap room={room} plan={plan} /></div>;
  } else {
    body = (
      <>
        {ended && <div className="phone-col" style={{ padding: 12 }}><h2 style={{ textAlign: 'center' }}>🏆 Final scores</h2><FinalScores room={room} plan={plan} /></div>}
        <PhoneTrack
          plan={plan} ts={ts} team={teamId ? room.teams[teamId] : undefined}
          recap={(id) => (teamId ? teamRecap(room, teamId, id) : {})}
          current={wait} startOther={personal ? () => wait : undefined}
          scored={personal && teamId ? scoredStops(room, plan, teamId) : undefined}
          header={
            <div className="card" style={{ display: 'grid', gap: 4 }}>
              <strong style={{ fontSize: 18 }}>{name ? `${t.spectateFree} ${name} ${t.spectateFreeEnd}` : t.spectateNobody}</strong>
              <span style={{ fontSize: 16 }}>{t.spectateBrowse}</span>
              <span style={{ fontSize: 16 }}>{t.spectateShare} <strong style={{ fontSize: 22, letterSpacing: 3 }}>{code}</strong></span>
              {isMaker && <span className="muted" style={{ fontSize: 16 }}>{t.spectateKeepOpen}</span>}
            </div>
          }
        />
      </>
    );
  }
  return (
    <>
      <div key={String(overview)} data-scroll style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', position: 'relative' }}>{body}</div>
      {canOverview && (
        <div className="phone-action"><div className="phone-col">
          <button className="secondary big" onClick={() => setOverview(!overview)}>{overview ? t.backToRoadmap : t.openOverview}</button>
        </div></div>
      )}
    </>
  );
}

/** One player's screen, shrunk to fit. Looking only: taps do nothing. */
function Mirror({ fb, code, uid, name }: { fb: Fb; code: string; uid: string; name: string }) {
  const t = trackConfig.text;
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const [loaded, setLoaded] = useState(false);
  const [screen, setScreen] = useState<LiveScreen | null>(null);
  const [slow, setSlow] = useState(false);

  useEffect(() => watchScreen(fb.db, code, uid, (s) => { if (s) setScreen(s); }), [fb.db, code, uid]);
  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setRoom({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (screen) return;
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, [screen]);
  useEffect(() => {
    const doc = frame.current?.contentDocument;
    if (loaded && doc && screen) showScreen(doc, screen.html);
  }, [loaded, screen]);

  const w = screen?.w ?? 375, h = screen?.h ?? 667;
  const scale = Math.min(room.w / w, room.h / h) || 0;
  return (
    <div ref={box} style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden' }}>
      <iframe
        ref={frame} title={`${t.spectateTitle} ${name}`} srcDoc={FRAME_DOC} sandbox="allow-same-origin" tabIndex={-1}
        onLoad={(e) => { const doc = e.currentTarget.contentDocument; if (doc) { copyStyles(doc); setLoaded(true); } }}
        style={{
          position: 'absolute', left: (room.w - w * scale) / 2, top: (room.h - h * scale) / 2, width: w, height: h, border: 'none',
          transform: `scale(${scale})`, transformOrigin: '0 0', pointerEvents: 'none', background: '#fff', borderRadius: 16,
          visibility: screen ? 'visible' : 'hidden',
        }}
      />
      {!screen && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', textAlign: 'center', padding: 20, gap: 8 }}>
          <h2 style={{ margin: 0 }}>{t.spectateLoading} {name}…</h2>
          {slow && <p style={{ margin: 0 }}>{t.spectateSlow}</p>}
        </div>
      )}
    </div>
  );
}
