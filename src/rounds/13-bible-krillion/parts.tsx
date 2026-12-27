// Small pieces of the Bible Krillion screen: the climb strip (sea floor ->
// sea -> sky -> high sky -> space), the tier badge and the team lists.
// Original CSS/emoji art. Answers are never shown here, only points.
import type { KrillionContent, Tier } from './content';
import type { PlayerRow, Status, TierOrMiss } from './logic/round';

export const css = `
.bk-root { position: absolute; inset: 0; display: flex; flex-direction: column; color: #f4efe6;
  background: linear-gradient(180deg, #1b1240 0%, #22305e 45%, #0f4a63 100%); font-size: 16px; }
.bk-root button { box-shadow: 0 3px 0 #0b0820; border-color: #0b0820; min-height: 48px; }
/* One centred column, so the screen does not stretch on a laptop. */
.bk-col { width: 100%; max-width: 560px; margin-left: auto; margin-right: auto; }
/* Very short screen (phone keyboard open): hide the team strip so the answer box keeps its room. */
@media (max-height: 460px) { .bk-strip { display: none; } }
.bk-card { background: rgba(9, 12, 36, 0.72); border: 2px solid rgba(255,255,255,0.25); border-radius: 16px; padding: 10px 12px; }
.bk-badge { display: inline-flex; align-items: center; gap: 6px; border-radius: 999px; padding: 2px 10px; font-weight: 900;
  border: 2px solid rgba(0,0,0,0.35); white-space: nowrap; font-size: 16px; }
.bk-krill { position: absolute; left: 50%; font-size: 30px; transform: translate(-50%, 50%);
  transition: bottom 1.4s cubic-bezier(.3,1.4,.5,1); filter: drop-shadow(0 0 6px rgba(255,255,255,0.6)); }
.bk-leaf { position: absolute; opacity: 0.18; pointer-events: none; font-size: 26px; animation: bk-sway 4s ease-in-out infinite alternate; }
@keyframes bk-sway { from { transform: rotate(-12deg) translateY(0); } to { transform: rotate(14deg) translateY(6px); } }
@keyframes bk-flash { 0% { box-shadow: 0 0 0 0 rgba(255,215,106,0.9); } 100% { box-shadow: 0 0 0 18px rgba(255,215,106,0); } }
.bk-land { animation: bk-flash 0.9s ease-out 1.2s both, pop 0.35s ease-out 1.2s both; }
`;

/** The five zones of the climb picture, top (rarest) to bottom, with their look. */
const ZONES: { tier: Tier; bg: string; deco: string }[] = [
  { tier: 'krillion', bg: 'radial-gradient(circle at 30% 30%, #6b4bb8 0, #120a33 70%)', deco: '✨' },
  { tier: 'deepCut', bg: 'linear-gradient(180deg, #24296b, #4a5fc0)', deco: '⭐' },
  { tier: 'rare', bg: 'linear-gradient(180deg, #6fb4ff, #bfe3ff)', deco: '🕊️' },
  { tier: 'schooler', bg: 'linear-gradient(180deg, #1c8fb0, #0d6b8f)', deco: '🫧' },
  { tier: 'plankton', bg: 'linear-gradient(180deg, #08405e, #4a3520)', deco: '🪸' },
];

/** Height (% from the bottom of the strip) the krill reaches for each tier. */
const HEIGHT: Record<TierOrMiss | 'start', number> = { start: 5, miss: 5, plankton: 5, schooler: 25, rare: 45, deepCut: 65, krillion: 85 };

/** The tall picture. `tier` = where the krill climbs to (null = waiting at the bottom). */
export function Climb({ c, tier, width = 62 }: { c: KrillionContent; tier: TierOrMiss | null; width?: number }) {
  return (
    <div role="img" aria-label={`Climb: ${tier ? c.tiers[tier].label : 'sea floor'}`}
      style={{ position: 'relative', width, height: '100%', minHeight: 200, borderRadius: 14, overflow: 'hidden', border: '2px solid rgba(255,255,255,0.35)', flex: 'none' }}>
      {ZONES.map((z, i) => (
        <div key={z.tier} style={{ position: 'absolute', left: 0, right: 0, top: `${i * 20}%`, height: '20.1%', background: z.bg, textAlign: 'center', paddingTop: 2 }}>
          <span aria-hidden style={{ position: 'absolute', bottom: 1, right: 3, opacity: 0.7, fontSize: 16 }}>{z.deco}</span>
          <span style={{ fontSize: 16, fontWeight: 900, lineHeight: 1.1, textShadow: '0 1px 2px #000' }}>
            {c.tiers[z.tier].emoji} {c.points[z.tier]}
          </span>
        </div>
      ))}
      <span className="bk-krill" style={{ bottom: `${HEIGHT[tier ?? 'start']}%` }} aria-hidden>{tier === 'miss' ? '🍂' : '🦐'}</span>
    </div>
  );
}

export function TierBadge({ c, tier, big }: { c: KrillionContent; tier: TierOrMiss; big?: boolean }) {
  const t = c.tiers[tier];
  return (
    <span className="bk-badge" style={{ background: t.color, color: t.ink, fontSize: big ? 20 : 16, padding: big ? '4px 14px' : undefined }}>
      <span aria-hidden>{t.emoji}</span>{t.label}
    </span>
  );
}

/** A status as an emoji + word (never colour alone). */
function statusText(c: KrillionContent, r: PlayerRow): string {
  if (!r.connected && r.status === 'playing') return `📴 ${c.text.statusOffline}`;
  const s: Record<Status, string> = {
    passed: `✅ ${c.text.statusPassed}`,
    out: `🏁 ${c.text.statusOut}`,
    playing: `⏳ ${c.text.statusPlaying}`,
  };
  return s[r.status];
}

/** The waiting screen list: every teammate's points and status. No answers. */
export function TeamList({ c, rows, meId }: { c: KrillionContent; rows: PlayerRow[]; meId: string }) {
  return (
    <div className="bk-card" style={{ display: 'grid', gap: 6 }}>
      <div style={{ fontWeight: 900 }}>{c.text.waitingFor}</div>
      {rows.map((r) => (
        <div key={r.id} style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap', opacity: r.connected || r.record ? 1 : 0.55 }}>
          <strong style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{r.name}{r.id === meId ? ` (${c.text.you})` : ''}</strong>
          <span style={{ whiteSpace: 'nowrap' }}>{r.points}/{c.passPoints}</span>
          <span style={{ whiteSpace: 'nowrap' }}>{statusText(c, r)}</span>
        </div>
      ))}
    </div>
  );
}

/** The thin bar at the bottom: team total and each player's points (✅ = passed). */
export function TeamStrip({ c, rows, meId }: { c: KrillionContent; rows: PlayerRow[]; meId: string }) {
  const total = rows.reduce((s, r) => s + r.points, 0);
  return (
    <div className="bk-strip" style={{ padding: '6px 8px calc(6px + env(safe-area-inset-bottom))', background: 'rgba(5, 6, 20, 0.75)', borderTop: '2px solid rgba(255,255,255,0.2)' }}>
      <div className="bk-col">
      <div style={{ fontWeight: 900 }}>🦃 {c.text.team} {total} {c.text.pts}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px' }}>
        {rows.map((r) => (
          <span key={r.id} style={{ fontWeight: r.id === meId ? 900 : 600, opacity: r.connected || r.record ? 1 : 0.55, whiteSpace: 'nowrap' }}>
            {r.name}{r.id === meId ? ` (${c.text.you})` : ''} {r.points}{r.status === 'passed' ? ' ✅' : ''}
          </span>
        ))}
      </div>
      </div>
    </div>
  );
}

/** A few faded autumn leaves in the background. */
export function Leaves() {
  const spots: [string, string, string][] = [['6%', '12%', '🍂'], ['78%', '30%', '🍁'], ['14%', '62%', '🍁'], ['70%', '80%', '🍂']];
  return <>{spots.map(([left, top, e], i) => <span key={i} className="bk-leaf" style={{ left, top, animationDelay: `${i * 0.7}s` }} aria-hidden>{e}</span>)}</>;
}
