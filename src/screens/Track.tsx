// The year as a trail: January -> December, one stop per round. Phones show
// their own team's trail (a squiggly road down the screen: the "main menu");
// the host shows one wide track with every team on it.
// Side stops (`side: true` in game.config.ts) branch off the main road and
// come back; they are still required and played in their normal order.
// Pure SVG + CSS. Never color alone: every stop also has an icon and text
// (✓ done, 📍 you are here, 🔒 locked).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PhotoViewer } from './PhotoViewer';
import { trackConfig } from '../config/track.config';
import { overviewConfig } from '../config/overview.config';
import type { PlannedRound } from '../core/plan';
import type { TeamInfo } from '../core/teams';
import { stopStatus, type StopStatus, type TeamState } from '../core/room';

export interface TrackStep {
  key: string;
  month: string;
  label: string;
  side: boolean;
  round?: PlannedRound; // undefined for the start and finish markers
}

/** Start marker, one stop per round, then the finish marker. */
export function trackSteps(plan: PlannedRound[]): TrackStep[] {
  return [
    { key: 'start', month: trackConfig.start.month, label: trackConfig.start.label, side: false },
    ...plan.map((r) => ({
      key: r.slot.id, month: trackConfig.months[r.slot.id] ?? '', label: r.slot.stop, side: !!r.slot.side, round: r,
    })),
    { key: 'finish', month: trackConfig.finish.month, label: trackConfig.finish.label, side: false },
  ];
}

/** Which step a team is on: 0 = start (lobby), 1..N = its current stop, N+1 = done. */
export function teamStepIndex(ts: TeamState | undefined, planLength: number): number {
  if (!ts) return 0;
  if (ts.phase === 'done') return planLength + 1;
  return ts.roundIndex + 1;
}

/** Bright colours per month: a light band behind the row and a vivid month label. */
export const SEASON: Record<string, { icon: string; band: string; pill: string }> = {
  Jan: { icon: '❄️', band: '#cdeaff', pill: '#4cc9f0' },
  Feb: { icon: '🏮', band: '#ffd1dc', pill: '#ff4d6d' },
  Mar: { icon: '🌱', band: '#d4f8c4', pill: '#52d64b' },
  Apr: { icon: '🌷', band: '#e4f9c8', pill: '#8ee000' },
  May: { icon: '🌸', band: '#ffd6f2', pill: '#ff5fc8' },
  Jun: { icon: '☀️', band: '#fff1a8', pill: '#ffc300' },
  Jul: { icon: '🏖️', band: '#c8f4ff', pill: '#00c2e0' },
  Aug: { icon: '🌻', band: '#ffefb0', pill: '#ffb000' },
  Sep: { icon: '🍎', band: '#ffd9c4', pill: '#ff7b2e' },
  Oct: { icon: '🍂', band: '#ffd8b8', pill: '#ff8c1a' },
  Nov: { icon: '🦃', band: '#f2dcc8', pill: '#d2691e' },
  Dec: { icon: '🎄', band: '#d6f5e3', pill: '#1fbf6b' },
};
const FINISH_SEASON = { icon: '🏁', band: '#e9ddff', pill: '#9b5de5' };
const seasonOf = (month: string) => SEASON[month] ?? FINISH_SEASON;

const COLORS = {
  road: '#7b2ff7',     // the road itself
  roadEdge: '#2b2118', // its outline (var(--ink))
  dash: '#ffd60a',     // middle line
  done: '#00b85c',
  locked: '#cfcfd6',
};

/** Long names go on two lines, split where the lines are most even. */
function labelLines(label: string, max = 12): string[] {
  const words = label.split(' ');
  if (label.length <= max || words.length < 2) return [label];
  let best = [label], worst = Infinity;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(' '), b = words.slice(k).join(' ');
    const longest = Math.max(a.length, b.length);
    if (longest < worst) { worst = longest; best = [a, b]; }
  }
  return best;
}

// ---------------------------------------------------------------- phone

const PW = 360;      // phone viewBox width (scales to the screen width)
const ROW = 140;     // height of one stop's row
const TOP = 70;      // y of the first row
const LEFT_X = 112;  // the road swings between these two x positions
const RIGHT_X = 248;
const SIDE_OUT = 72; // how far a side stop sits off the road

function phoneRoadX(i: number) { return i % 2 === 0 ? LEFT_X : RIGHT_X; }
function phoneRowY(i: number) { return TOP + i * ROW; }
/** Where a step's dot is drawn: on the road, or out to the side for side stops. */
function phoneDot(i: number, side: boolean) {
  const x = phoneRoadX(i);
  return { x: side ? x + (x === LEFT_X ? -SIDE_OUT : SIDE_OUT) : x, y: phoneRowY(i) };
}

/** The winding road: smooth S-bends through every row. */
function phoneRoadPath(count: number): string {
  let d = `M ${phoneRoadX(0)} ${phoneRowY(0) - 50}`;
  d += ` L ${phoneRoadX(0)} ${phoneRowY(0)}`;
  for (let i = 1; i < count; i++) {
    const x0 = phoneRoadX(i - 1), y0 = phoneRowY(i - 1), x1 = phoneRoadX(i), y1 = phoneRowY(i);
    d += ` C ${x0} ${y0 + ROW / 2}, ${x1} ${y1 - ROW / 2}, ${x1} ${y1}`;
  }
  return d + ` L ${phoneRoadX(count - 1)} ${phoneRowY(count - 1) + 50}`;
}

/** A side stop's little loop: off the road to the dot and back. */
function phoneSpurPath(i: number): string {
  const x = phoneRoadX(i), y = phoneRowY(i), dot = phoneDot(i, true);
  return `M ${x} ${y - 40} Q ${dot.x} ${y - 40}, ${dot.x} ${y} Q ${dot.x} ${y + 40}, ${x} ${y + 40}`;
}

export interface StopRecap { score?: number; detail?: string; awards?: string[]; skipped?: boolean }

/**
 * The phone's trail (main menu). Tap a stop to open its pop-up; ◀ ▶ (or a
 * swipe) moves between stops. Done stops show the team's points, the
 * current stop shows `current` (the leader's Start button or a waiting line),
 * later stops are locked. Scrolls to the current stop by itself.
 */
export function PhoneTrack({ plan, ts, team, recap, current, replay, header, autoOpen, scored, startOther }: {
  plan: PlannedRound[];
  ts: TeamState | undefined;
  team?: TeamInfo;
  recap: (roundId: string) => StopRecap;  // what the team got at a done stop
  current?: ReactNode;                    // inside the current stop's pop-up
  replay?: (index: number) => ReactNode;  // inside a done stop's pop-up ("Play again")
  header?: ReactNode;                     // card above the trail
  autoOpen?: boolean;                     // open the current stop's pop-up when the team arrives there
  scored?: Set<number>;                   // personal room: every stop is open, these (plan indexes) are done
  startOther?: (index: number) => ReactNode; // personal room: inside an open stop's pop-up that is not the current one
}) {
  const steps = trackSteps(plan);
  const here = teamStepIndex(ts, plan.length);
  const [open, setOpen] = useState<number | null>(null); // plan index of the open pop-up
  const stepRefs = useRef<(SVGGElement | null)[]>([]);

  // Scroll the phone's screen (the nearest [data-scroll] box) so step i is in the top part.
  const scrollTo = (i: number, smooth = true) => {
    const el = stepRefs.current[i];
    const box = el?.closest('[data-scroll]');
    if (!el || !box) return;
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - box.clientHeight * 0.25;
    box.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
  };
  useEffect(() => { scrollTo(here); }, [here, ts?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Arriving at a new stop: open its pop-up once (also when autoOpen turns on, e.g. after the welcome pop-up).
  const arrivedAt = ts?.phase === 'trail' ? `${ts.roundId}:${ts.roundIndex}` : null;
  useEffect(() => {
    if (autoOpen && arrivedAt && ts) setOpen(ts.roundIndex);
  }, [arrivedAt, autoOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const show = (i: number | null) => {
    setOpen(i);
    if (i != null) scrollTo(i + 1);
  };
  const tapStop = (i: number) => show(open === i ? null : i);

  const height = phoneRowY(steps.length - 1) + 90;
  const road = phoneRoadPath(steps.length);

  return (
    <div style={{ position: 'relative', paddingBottom: open != null ? 300 : 24 }}>
      {header && <div style={{ padding: '12px 12px 0' }}>{header}</div>}
      <svg
        viewBox={`0 0 ${PW} ${height}`}
        style={{ width: '100%', maxWidth: 480, display: 'block', margin: '0 auto' }}
        role="list"
        aria-label="Your 2026 trail"
      >
        {/* bright month bands behind each row */}
        {steps.map((st, i) => (
          <rect key={st.key + '-band'} x="0" y={phoneRowY(i) - ROW / 2} width={PW} height={ROW} fill={seasonOf(st.month).band} />
        ))}
        {/* the road: dark edge, purple lane, yellow dashes; side-stop loops are thinner */}
        {steps.map((st, i) => st.side && (
          <g key={st.key + '-spur'} fill="none" strokeLinecap="round">
            <path d={phoneSpurPath(i)} stroke={COLORS.roadEdge} strokeWidth="22" />
            <path d={phoneSpurPath(i)} stroke={COLORS.road} strokeWidth="15" />
            <path d={phoneSpurPath(i)} stroke={COLORS.dash} strokeWidth="2.5" strokeDasharray="8 8" />
          </g>
        ))}
        <path d={road} fill="none" stroke={COLORS.roadEdge} strokeWidth="38" strokeLinecap="round" />
        <path d={road} fill="none" stroke={COLORS.road} strokeWidth="30" strokeLinecap="round" />
        <path d={road} fill="none" stroke={COLORS.dash} strokeWidth="3.5" strokeDasharray="14 12" />

        {steps.map((st, i) => {
          const isMarker = !st.round;
          const index = i - 1; // plan index
          const status: StopStatus | 'marker' = isMarker ? 'marker' : stopStatus(ts, index, scored);
          const isHere = i === here;
          const dot = phoneDot(i, st.side);
          const roadX = phoneRoadX(i);
          const labelLeft = roadX === RIGHT_X; // label on the other side of the road
          const lx = labelLeft ? 196 : 164;
          const anchor = labelLeft ? 'end' : 'start';
          const season = seasonOf(st.month);
          const r = isHere ? 32 : st.side ? 24 : 28;
          const fill = isHere ? (team?.color ?? '#ffd60a')
            : status === 'done' || (isMarker && i < here) ? COLORS.done
            : status === 'locked' || (isMarker && i > here) ? COLORS.locked
            : '#fff';
          const icon = isHere ? (team?.symbol ?? '🚐')
            : isMarker ? (i === 0 ? '🚩' : '🏁')
            : status === 'done' ? '✓' : status === 'locked' ? '🔒' : '•';
          const rec = status === 'done' && st.round ? recap(st.round.slot.id) : undefined;
          const lines = labelLines(st.label, 14);
          const selected = open === index && !isMarker;
          const interactive = !isMarker;
          return (
            <g
              key={st.key}
              ref={(el) => { stepRefs.current[i] = el; }}
              role={interactive ? 'button' : 'listitem'}
              tabIndex={interactive ? 0 : undefined}
              aria-label={interactive ? `${st.month} ${st.label}: ${status === 'locked' ? 'locked' : status}` : st.label}
              onClick={interactive ? () => tapStop(index) : undefined}
              onKeyDown={interactive ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapStop(index); } } : undefined}
              style={{ cursor: interactive ? 'pointer' : undefined, outline: 'none' }}
            >
              {/* big invisible tap area: the whole row */}
              <rect x="0" y={phoneRowY(i) - ROW / 2 + 4} width={PW} height={ROW - 8} fill="transparent" />
              {selected && <rect x="4" y={phoneRowY(i) - ROW / 2 + 6} width={PW - 8} height={ROW - 12} rx="18" fill="none" stroke={COLORS.roadEdge} strokeWidth="4" strokeDasharray="10 6" />}
              {/* the stop */}
              {isHere && <circle cx={dot.x} cy={dot.y} r={r + 9} fill="none" stroke={team?.color ?? '#ffd60a'} strokeWidth="5" opacity="0.7"><animate attributeName="r" values={`${r + 4};${r + 12};${r + 4}`} dur="1.6s" repeatCount="indefinite" /></circle>}
              <circle cx={dot.x} cy={dot.y} r={r} fill={fill} stroke={COLORS.roadEdge} strokeWidth="4" strokeDasharray={st.side && !isHere ? '7 4' : undefined} />
              <text x={dot.x} y={dot.y + (icon === '✓' ? 10 : 8)} textAnchor="middle" fontSize={icon === '✓' ? 30 : isHere ? 28 : 22} fontWeight="900" fill={icon === '✓' ? '#fff' : COLORS.roadEdge}>{icon}</text>
              {isHere && (
                <g>
                  <circle cx={dot.x + r - 4} cy={dot.y - r + 4} r="14" fill="#fff" stroke={COLORS.roadEdge} strokeWidth="3" />
                  <text x={dot.x + r - 4} y={dot.y - r + 10} textAnchor="middle" fontSize="16">📍</text>
                </g>
              )}
              {/* month label, stop name and what happened there */}
              <g>
                <rect
                  x={labelLeft ? lx - 74 : lx} y={phoneRowY(i) - 50} width="74" height="26" rx="13"
                  fill={season.pill} stroke={COLORS.roadEdge} strokeWidth="3"
                />
                <text x={labelLeft ? lx - 37 : lx + 37} y={phoneRowY(i) - 31} textAnchor="middle" fontSize="16" fontWeight="900" fill={COLORS.roadEdge}>
                  {SEASON[st.month] ? `${season.icon} ${st.month.toUpperCase().slice(0, 3)}` : `${season.icon} END`}
                </text>
                <text x={lx} y={phoneRowY(i) - 2} textAnchor={anchor} fontSize="18" fontWeight="900" fill={COLORS.roadEdge} opacity={status === 'locked' ? 0.55 : 1}>
                  {lines.map((l, k) => <tspan key={k} x={lx} dy={k ? 21 : 0}>{l}</tspan>)}
                </text>
                <text x={lx} y={phoneRowY(i) - 2 + lines.length * 21 + 2} textAnchor={anchor} fontSize="16" fontWeight="700" fill={COLORS.roadEdge}>
                  {isHere ? trackConfig.text.youAreHere
                    : status === 'locked' ? '🔒 Locked'
                    : rec ? (rec.skipped ? '✓ Skipped' : `✓ ${rec.score ?? 0} pts`)
                    : st.side ? '↪ Side stop' : ''}
                </text>
              </g>
            </g>
          );
        })}
      </svg>

      {open != null && plan[open] && (
        <StopPopup
          plan={plan}
          index={open}
          ts={ts}
          recap={recap}
          current={current}
          replay={replay}
          scored={scored}
          startOther={startOther}
          onClose={() => setOpen(null)}
          onMove={(d) => show(Math.max(0, Math.min(plan.length - 1, open + d)))}
        />
      )}
    </div>
  );
}

/** A stop's pop-up: month, name, blurb, and the team's result or what to do next. */
function StopPopup({ plan, index, ts, recap, current, replay, scored, startOther, onClose, onMove }: {
  plan: PlannedRound[]; index: number; ts: TeamState | undefined;
  recap: (roundId: string) => StopRecap; current?: ReactNode; replay?: (index: number) => ReactNode;
  scored?: Set<number>; startOther?: (index: number) => ReactNode;
  onClose: () => void; onMove: (delta: number) => void;
}) {
  const r = plan[index];
  const status = stopStatus(ts, index, scored);
  const month = trackConfig.months[r.slot.id] ?? '';
  const season = seasonOf(month);
  const currentStop = ts && ts.phase !== 'done' ? plan[ts.roundIndex] : plan[0];
  const rec = status === 'done' ? recap(r.slot.id) : undefined;
  const swipe = useRef<{ x: number; y: number } | null>(null);

  return (
    <div
      role="dialog"
      aria-label={`${r.slot.stop} details`}
      className="pop no-squeeze" // a column that never squeezes its parts: too tall = it scrolls, the photo keeps its size
      onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => {
        const s = swipe.current;
        swipe.current = null;
        if (!s) return;
        const dx = e.clientX - s.x, dy = e.clientY - s.y;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) onMove(dx < 0 ? 1 : -1);
      }}
      style={{
        position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 40, maxHeight: '85dvh', overflowY: 'auto',
        width: '100%', maxWidth: 560, margin: '0 auto',
        background: '#fff', border: '3px solid var(--ink)', borderBottom: 'none', borderTop: `8px solid ${season.pill}`,
        borderRadius: '24px 24px 0 0', boxShadow: '0 -2px 28px #0005',
        padding: '12px calc(14px + var(--safe-right)) calc(14px + var(--safe-bottom)) calc(14px + var(--safe-left))',
        gap: 10, touchAction: 'pan-y',
      }}
    >
      <div className="row" style={{ justifyContent: 'space-between', gap: 6, flexWrap: 'nowrap' }}>
        <span className="month-pill" style={{ background: season.pill }}>
          {season.icon} {month.toUpperCase()}
        </span>
        <span className="eyebrow" style={{ flex: 1, textAlign: 'center' }}>
          Stop {index + 1} of {plan.length}
        </span>
        <button className="secondary" onClick={onClose} aria-label="Close" style={{ minWidth: 48, minHeight: 48, padding: 0 }}>✕</button>
      </div>
      {/* Main events have a display picture (locked stops show it too, greyed, as a teaser). */}
      {overviewConfig.rounds[r.slot.id]?.gallery && (
        <StopPhoto key={r.slot.id} src={overviewConfig.rounds[r.slot.id].photo} photos={overviewConfig.rounds[r.slot.id].gallery} focus={overviewConfig.rounds[r.slot.id].focus} locked={status === 'locked'} />
      )}
      <div>
        <div style={{ fontSize: 24, fontWeight: 900, lineHeight: 1.15 }}>
          {status === 'done' ? '✓ ' : status === 'locked' ? '🔒 ' : '📍 '}{r.slot.stop}
        </div>
        {/* "↪ Side stop" and the round's game name (when it differs from the stop name) */}
        {(r.slot.side || (status !== 'locked' && r.def.title !== r.slot.stop)) && (
          <div className="muted" style={{ fontSize: 16, fontWeight: 700 }}>
            {[r.slot.side && '↪ Side stop', status !== 'locked' && r.def.title !== r.slot.stop && r.def.title].filter(Boolean).join(' · ')}
          </div>
        )}
      </div>

      {status === 'locked' ? (
        <div style={{ fontSize: 18, fontWeight: 700 }}>
          🔒 {trackConfig.text.lockedFirst} <strong>{currentStop?.slot.stop}</strong> first.
        </div>
      ) : (
        (trackConfig.blurbs[r.slot.id] ?? r.def.instructions) && <p style={{ margin: 0, fontSize: 18 }}>{trackConfig.blurbs[r.slot.id] ?? r.def.instructions}</p>
      )}

      {status === 'done' && rec && (
        <div className="card" style={{ padding: 10, background: '#dcfbe9', display: 'grid', gap: 4, boxShadow: 'none' }}>
          <strong style={{ fontSize: 20 }}>{rec.skipped ? '⤼ Skipped' : `⭐ ${rec.score ?? 0} pts`}</strong>
          {rec.detail && !rec.skipped && <span>{rec.detail}</span>}
          {rec.awards?.map((a, k) => <span key={k} style={{ fontSize: 16 }}>🏅 {a}</span>)}
        </div>
      )}
      {status === 'current' && (startOther && index !== ts?.roundIndex ? startOther(index) : current)}
      {status === 'done' && replay?.(index)}

      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <button className="secondary" onClick={() => onMove(-1)} disabled={index === 0} style={{ minWidth: 110 }}>◀ Prev</button>
        <button className="secondary" onClick={() => onMove(1)} disabled={index === plan.length - 1} style={{ minWidth: 110 }}>Next ▶</button>
      </div>
    </div>
  );
}

/** A stop's display picture in its pop-up: cropped to 16:9, hidden if the file is missing. Tap = full-screen photo roll (not on locked stops). */
function StopPhoto({ src, photos, focus, locked }: { src: string; photos?: string[]; focus?: string; locked: boolean }) {
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  if (failed) return null;
  const roll = photos?.length ? [src, ...photos.filter((p) => p !== src)] : [src];
  return (
    <>
      <button
        type="button" disabled={locked} onClick={() => setOpen(true)} aria-label="Open the photos"
        style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', maxHeight: 'min(190px, 26dvh)', flexShrink: 0, padding: 0, borderRadius: 16, border: '3px solid var(--ink)',
          overflow: 'hidden', background: '#2b2118', boxShadow: 'none', display: 'block', cursor: locked ? 'default' : 'zoom-in', opacity: 1 }}
      >
        <img
          src={src} alt="" decoding="async" onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: focus ?? overviewConfig.focus, display: 'block', filter: locked ? 'grayscale(0.7) brightness(0.85)' : undefined }}
        />
        {locked
          ? <span className="pill" style={{ position: 'absolute', right: 8, bottom: 8, fontSize: 16 }}>🔒 Coming up</span>
          : <span aria-hidden style={{ position: 'absolute', right: 8, bottom: 8, background: 'rgba(0,0,0,0.55)', color: '#fff', borderRadius: 99, padding: '2px 10px', fontSize: 16, fontWeight: 800 }}>🔍 {roll.length > 1 ? `${roll.length} photos` : ''}</span>}
      </button>
      {open && <PhotoViewer photos={roll} start={0} onClose={() => setOpen(false)} />}
    </>
  );
}

// ---------------------------------------------------------------- host

const W = 1400;
const H = 388;
const ROAD_MID = 168;
const EDGE = 64; // space left and right of the first and last stop

/** The host road's height at x: a gentle wave. */
function hostRoadY(x: number) {
  return ROAD_MID + Math.sin((x / W) * Math.PI * 4.4) * 36;
}

function hostDot(i: number, count: number, side: boolean) {
  const x = EDGE + (count <= 1 ? 0 : (i / (count - 1)) * (W - 2 * EDGE));
  const y = hostRoadY(x);
  return { x, y: side ? y + 84 : y };
}

const PHASE_ICON: Record<string, string> = { trail: '🗺️', intro: '✋', playing: '▶', results: '🏁', done: '✅' };

/** The big screen: the whole year, with every team's token at its stop. */
export function HostTrack({ plan, teams }: {
  plan: PlannedRound[];
  teams: { id: string; info: TeamInfo; ts: TeamState | undefined }[];
}) {
  const steps = trackSteps(plan);
  const pts = steps.map((st, i) => hostDot(i, steps.length, st.side));
  // The road passes through the main stops only; side stops get a loop off it.
  const road = Array.from({ length: 121 }, (_, k) => {
    const x = EDGE + (k / 120) * (W - 2 * EDGE);
    return `${k === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${hostRoadY(x).toFixed(1)}`;
  }).join(' ');
  const spur = (i: number) => {
    const p = pts[i], a = p.x - 34, b = p.x + 34;
    return `M ${a} ${hostRoadY(a)} Q ${a} ${p.y}, ${p.x} ${p.y} Q ${b} ${p.y}, ${b} ${hostRoadY(b)}`;
  };
  const furthest = Math.max(0, ...teams.map((t) => teamStepIndex(t.ts, plan.length)));

  // Teams on each step, stacked above the step.
  const byStep = new Map<number, typeof teams>();
  for (const t of teams) {
    const i = teamStepIndex(t.ts, plan.length);
    byStep.set(i, [...(byStep.get(i) ?? []), t]);
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', maxHeight: '46dvh', display: 'block' }} role="img" aria-label="Every team on the 2026 trail">
      <defs>
        <linearGradient id="host-sky" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#cdeaff" />
          <stop offset="30%" stopColor="#d4f8c4" />
          <stop offset="55%" stopColor="#fff1a8" />
          <stop offset="80%" stopColor="#ffd8b8" />
          <stop offset="100%" stopColor="#d6f5e3" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width={W} height={H} rx="24" fill="url(#host-sky)" stroke="var(--ink)" strokeWidth="4" />
      <text x="20" y="40" fontSize="26" fontWeight="900">🗓️ 2026</text>
      {steps.map((st, i) => st.side && (
        <g key={st.key + '-spur'} fill="none" strokeLinecap="round">
          <path d={spur(i)} stroke={COLORS.roadEdge} strokeWidth="18" />
          <path d={spur(i)} stroke={COLORS.road} strokeWidth="12" />
          <path d={spur(i)} stroke={COLORS.dash} strokeWidth="2" strokeDasharray="8 8" />
        </g>
      ))}
      <path d={road} fill="none" stroke={COLORS.roadEdge} strokeWidth="28" strokeLinecap="round" strokeLinejoin="round" />
      <path d={road} fill="none" stroke={COLORS.road} strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
      <path d={road} fill="none" stroke={COLORS.dash} strokeWidth="3" strokeDasharray="14 14" />
      {steps.map((st, i) => {
        const p = pts[i];
        const reached = i <= furthest;
        const isEnd = i === 0 || i === steps.length - 1;
        const season = seasonOf(st.month);
        return (
          <g key={st.key}>
            <circle
              cx={p.x} cy={p.y} r={isEnd ? 22 : st.side ? 16 : 18}
              fill={reached ? season.pill : COLORS.locked} stroke="var(--ink)" strokeWidth="4"
              strokeDasharray={st.side ? '6 3' : undefined}
            />
            <text x={p.x} y={p.y + 7} textAnchor="middle" fontSize={isEnd ? 22 : 17} fontWeight="900">
              {i === 0 ? '🚩' : i === steps.length - 1 ? '🏁' : season.icon}
            </text>
          </g>
        );
      })}
      {/* month (below the stop) and stop name, drawn with a light halo */}
      {steps.map((st, i) => {
        const p = pts[i];
        const lines = labelLines(st.side ? `↪ ${st.label}` : st.label, 11);
        return (
          <g key={st.key + '-label'} fontWeight="800" stroke="#ffffff" strokeWidth="5" strokeLinejoin="round" paintOrder="stroke">
            {st.month !== trackConfig.finish.month && (
              <text x={p.x} y={p.y + 44} textAnchor="middle" fontSize="18" fontWeight="900">{st.month.toUpperCase()}</text>
            )}
            <text x={p.x} y={p.y + 64} textAnchor="middle" fontSize="16">
              {lines.map((l, k) => (
                // A long single word (e.g. "Thanksgiving") is squeezed a little so it doesn't touch its neighbours.
                <tspan key={k} x={p.x} dy={k ? 18 : 0} {...(l.length > 11 ? { textLength: 80, lengthAdjust: 'spacingAndGlyphs' } : {})}>{l}</tspan>
              ))}
            </text>
          </g>
        );
      })}
      {/* team tokens: team colour + symbol + what they are doing */}
      {[...byStep.entries()].map(([i, list]) => list.map((t, k) => {
        const p = pts[i];
        // Up to 2 tokens in a column (so they stay on screen); more teams on one step make more columns.
        const cols = Math.ceil(list.length / 2);
        const x = p.x + (Math.floor(k / 2) - (cols - 1) / 2) * 40;
        const y = p.y - 46 - (k % 2) * 40;
        const icon = PHASE_ICON[t.ts?.phase ?? ''] ?? '🚩';
        return (
          <g key={t.id} style={{ transform: `translate(${x}px, ${y}px)`, transition: 'transform 1.2s cubic-bezier(.5,0,.3,1)' }}>
            <title>{t.info.name}</title>
            <circle r="18" fill={t.info.color} stroke="var(--ink)" strokeWidth="3" />
            <text y="7" textAnchor="middle" fontSize="20">{t.info.symbol}</text>
            <circle cx="17" cy="-13" r="10" fill="#fff" stroke="var(--ink)" strokeWidth="2" />
            <text x="17" y="-8" textAnchor="middle" fontSize="12">{icon}</text>
          </g>
        );
      }))}
    </svg>
  );
}
