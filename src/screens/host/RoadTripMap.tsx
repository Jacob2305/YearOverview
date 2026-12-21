// The road trip through 2026: a winding road with a stop for each round.
// The van drives to the current stop. Pure SVG + CSS.
import type { PlannedRound } from '../../core/plan';

const W = 1200;
const H = 260;

/** Points along a wavy road, evenly spaced. */
function stopPosition(i: number, count: number) {
  const x = 60 + (count <= 1 ? 0 : (i / (count - 1)) * (W - 120));
  const y = H / 2 + Math.sin(i * 1.1) * 70;
  return { x, y };
}

export function RoadTripMap({ plan, current, done, final }: {
  plan: PlannedRound[];
  current: number;   // index of the current stop
  done: number;      // how many stops are finished
  final?: boolean;   // van at the finish flag
}) {
  const count = plan.length + 1; // +1 for the finish
  const pts = Array.from({ length: count }, (_, i) => stopPosition(i, count));
  const road = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const van = pts[final ? count - 1 : Math.min(current, count - 1)];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Road trip map">
      <rect x="0" y="0" width={W} height={H} rx="24" fill="#ffe9c4" stroke="var(--ink)" strokeWidth="4" />
      {/* decorations */}
      <text x="140" y="45" fontSize="34">🌲</text>
      <text x="520" y="250" fontSize="34">⛰️</text>
      <text x="900" y="50" fontSize="34">🌊</text>
      <text x="1080" y="240" fontSize="34">🌳</text>
      {/* road */}
      <path d={road} fill="none" stroke="var(--ink)" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" />
      <path d={road} fill="none" stroke="#8a7a6a" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
      <path d={road} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="14 14" />
      {/* stops */}
      {plan.map((r, i) => {
        const p = pts[i];
        const isDone = i < done;
        const isNow = i === current && !final;
        return (
          <g key={r.slot.id}>
            <circle cx={p.x} cy={p.y} r={isNow ? 24 : 18} fill={isDone ? 'var(--good)' : isNow ? 'var(--sun)' : '#fff'} stroke="var(--ink)" strokeWidth="4" />
            <text x={p.x} y={p.y + 7} textAnchor="middle" fontSize="20" fontWeight="900">{isDone ? '✓' : i + 1}</text>
            <text x={p.x} y={p.y + (i % 2 ? -36 : 50)} textAnchor="middle" fontSize="17" fontWeight={isNow ? 900 : 600}>
              {r.slot.stop}
            </text>
          </g>
        );
      })}
      {/* finish */}
      <text x={pts[count - 1].x} y={pts[count - 1].y + 14} textAnchor="middle" fontSize="40">🏁</text>
      {/* van */}
      <g style={{ transform: `translate(${van.x}px, ${van.y - 34}px)`, transition: 'transform 1.6s cubic-bezier(.5,0,.3,1)' }}>
        <text x="0" y="0" textAnchor="middle" fontSize="44" style={{ animation: 'bounce 0.6s ease-in-out infinite alternate' }}>🚐</text>
      </g>
    </svg>
  );
}
