// Shared look of the YWC round (original CSS/emoji art) and the team list.
import type { Team, YwcContent } from './content';
import type { PlayerRow, Status } from './logic/round';

export const css = `
.ywc-root { position: absolute; inset: 0; display: flex; flex-direction: column; font-size: 16px; color: #1b2a3a;
  background: linear-gradient(180deg, #e6f2ff 0%, #f7fbff 55%, #fff6e8 100%); }
/* Screens stay phone-width (about 520px, centred) on a big screen. */
.ywc-scroll { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 10px;
  padding: 10px max(10px, calc((100% - 520px) / 2)) calc(14px + env(safe-area-inset-bottom)); }
.ywc-top { display: flex; justify-content: space-between; gap: 6px; font-weight: 900;
  padding: 6px max(12px, calc((100% - 520px) / 2)) 0; }
.ywc-small { font-size: 16px; opacity: 0.75; font-weight: 800; }
.ywc-card { background: #fff; border: 3px solid #1b2a3a; border-radius: 16px; padding: 10px 12px; }
.ywc-couch-label { position: absolute; transform: translate(-50%, -50%); font-weight: 900; font-size: 16px; color: #6b3f1d;
  background: #f3dcc4; border: 2px solid #6b3f1d; border-radius: 999px; padding: 2px 10px; white-space: nowrap; }
.ywc-centre { position: absolute; transform: translate(-50%, -50%); text-align: center; font-weight: 900; font-size: 18px;
  line-height: 1.25; background: rgba(255,255,255,0.85); border: 2px solid #1b2a3a; border-radius: 14px; padding: 6px 8px; }
.ywc-cushion, .ywc-chair, .ywc-empty, .ywc-token { position: absolute; transform: translate(-50%, -50%); }
.ywc-cushion { background: #8a5a35; border: 3px solid #4d2f17; border-radius: 14px 14px 8px 8px;
  box-shadow: inset 0 -8px 0 #6b3f1d; }
.ywc-chair { background: #d9dee5; border: 2px solid #9aa4b1; border-radius: 10px; }
.ywc-empty { border: 3px dashed #1b2a3a; border-radius: 12px; background: rgba(255,255,255,0.8); text-align: center;
  font-size: 16px; line-height: 1.1; font-weight: 800; display: flex; flex-direction: column; justify-content: center; }
.ywc-token { border: 3px solid; border-radius: 12px; display: flex; flex-direction: column; justify-content: center;
  align-items: center; padding: 2px 3px; transition: left 0.6s ease-in-out, top 0.6s ease-in-out; }
.ywc-real { font-weight: 900; font-size: 16px; line-height: 1.15; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ywc-secret { font-size: 16px; line-height: 1.15; border-radius: 6px; padding: 0 4px; max-width: 100%; overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap; background: rgba(27,42,58,0.12); }
.ywc-secret-on { background: #ffd76a; font-weight: 900; animation: pop 0.35s ease-out both; }
.ywc-badge { position: absolute; top: -10px; left: -8px; color: #fff; font-weight: 900; font-size: 16px; width: 24px; height: 24px;
  line-height: 20px; border-radius: 50%; text-align: center; border: 2px solid #1b2a3a; }
.ywc-caller { position: absolute; top: -14px; right: -10px; font-size: 20px; }
`;

const ICON: Record<Status, string> = { theme: '❄️', team: '🎳', couch: '🛋️', done: '✅' };

/** Each teammate: what they are on, and their score once done. */
export function TeamList({ c, rows, meId }: { c: YwcContent; rows: PlayerRow[]; meId: string }) {
  const label: Record<Status, string> = { theme: c.text.statusTheme, team: c.text.statusTeam, couch: c.text.statusCouch, done: c.text.statusDone };
  return (
    <div className="ywc-card" style={{ display: 'grid', gap: 4 }}>
      {rows.map((r) => (
        <div key={r.id} style={{ display: 'flex', gap: 8, alignItems: 'center', opacity: r.connected ? 1 : 0.55 }}>
          <span aria-hidden>{ICON[r.status]}</span>
          <span style={{ flex: 1, fontWeight: r.id === meId ? 900 : 600 }}>{r.name}{r.connected ? '' : ' 📴'}</span>
          <span>{label[r.status]}{r.status === 'done' ? ` · ${r.score}` : ''}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * For a player who is done: every teammate still playing, live (their saved
 * records update as they move): the 4 couch seats (colour + symbol, never the
 * secret names) and their turns.
 */
export function Spectate({ c, rows, meId, teams }: { c: YwcContent; rows: PlayerRow[]; meId: string; teams: readonly Team[] }) {
  const label: Record<Status, string> = { theme: c.text.statusTheme, team: c.text.statusTeam, couch: c.text.statusCouch, done: c.text.statusDone };
  const playing = rows.filter((r) => r.id !== meId && r.connected && r.status !== 'done');
  if (!playing.length) return null;
  return (
    <div className="ywc-card" style={{ display: 'grid', gap: 8, borderColor: '#3b7dd8' }}>
      <div style={{ fontWeight: 900 }}>{c.text.spectating}</div>
      {playing.map((r) => {
        const seats = r.status === 'couch' ? r.record?.seats?.slice(0, c.couch.couchSize) : undefined;
        return (
          <div key={r.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ flex: 1, fontWeight: 800 }}>{r.name}</span>
            {seats ? (
              <>
                <span aria-label={`${r.record!.cc} of ${c.couch.couchSize} on the couch`} style={{ display: 'flex', gap: 2 }}>
                  🛋️
                  {seats.map((p, i) => {
                    const tm = p >= 0 ? c.teams[teams[p]] : null;
                    return (
                      <span key={i} aria-hidden style={{ width: 26, height: 26, borderRadius: 6, textAlign: 'center', lineHeight: '24px',
                        fontWeight: 900, color: '#fff', background: tm ? tm.color : '#fff', border: '2px solid #1b2a3a' }}>
                        {tm ? tm.symbol : ''}
                      </span>
                    );
                  })}
                </span>
                <span>{c.text.spectateLine(r.record!.turns)}</span>
              </>
            ) : <span>{label[r.status]}</span>}
          </div>
        );
      })}
    </div>
  );
}
