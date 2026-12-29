// A small ☰ button in the corner during a minigame (the top bar is hidden then).
// It opens a menu: 👑 the leader can take the whole team back to the roadmap
// (writes go/{uid} = backKey; the host engine moves the team), and anyone can leave the room.
import { useState } from 'react';
import { trackConfig } from '../../config/track.config';
import { actingLeader, backKey, setGo, type Fb, type Room } from '../../core/room';

export function RoundMenu({ fb, code, uid, room, teamId, onLeave, onSpectate }: {
  fb: Fb; code: string; uid: string; room: Room; teamId: string; onLeave: () => void; onSpectate: () => void;
}) {
  const t = trackConfig.text;
  const [open, setOpen] = useState(false);
  const key = backKey(room.teamState[teamId]);
  const isLeader = actingLeader(room, teamId) === uid;
  const asked = key != null && room.go[uid] === key;

  const back = () => {
    if (!key || !confirm(t.backToRoadmapConfirm)) return;
    setGo(fb.db, code, uid, key).catch((e) => console.warn('Back to roadmap not saved', e));
    setOpen(false);
  };

  if (!open) {
    return (
      <button
        className="secondary" aria-label={t.roundMenuTitle} onClick={() => setOpen(true)}
        style={{ position: 'fixed', top: 'calc(6px + env(safe-area-inset-top))', right: 6, zIndex: 70, width: 48, height: 48, minHeight: 48, padding: 0, fontSize: 22, opacity: 0.85 }}
      >
        {t.roundMenu}
      </button>
    );
  }
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 80, background: '#0006', display: 'flex', alignItems: 'flex-end' }} onClick={() => setOpen(false)}>
      <div
        role="dialog" aria-label={t.roundMenuTitle} className="pop" onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 560, margin: '0 auto', background: '#fff', border: '3px solid var(--ink)', borderBottom: 'none',
          borderRadius: '24px 24px 0 0', padding: '16px calc(14px + var(--safe-right)) calc(14px + var(--safe-bottom)) calc(14px + var(--safe-left))',
          display: 'grid', gap: 10,
        }}
      >
        {isLeader
          ? <button className="big" onClick={back} disabled={!key || asked}>{asked ? '⏳ …' : t.backToRoadmapStop}</button>
          : <div className="muted" style={{ fontSize: 16, textAlign: 'center' }}>{t.backToRoadmapNote}</div>}
        <button className="secondary big" onClick={() => { setOpen(false); onSpectate(); }}>{t.spectateInstead}</button>
        <button className="secondary big" onClick={() => { setOpen(false); onLeave(); }}>{t.leaveRoom}</button>
        <button className="secondary big" onClick={() => setOpen(false)}>{t.keepPlaying}</button>
      </div>
    </div>
  );
}
