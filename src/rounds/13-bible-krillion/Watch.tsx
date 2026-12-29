// For a player who is finished: watch a teammate who is still playing. Shows
// their question, clock, what they type and their last answer, live. Tap a name
// to switch. When that teammate finishes, it moves on to someone else.
import { useEffect, useState } from 'react';
import type { RoundNet } from '../types';
import type { KrillionContent } from './content';
import type { BankPrompt } from './logic/bank';
import {
  nextPrompt, questionKey, questionLeftMs, startKey, type PlayerRow, type QuestionStart, type Rules, type TierOrMiss,
} from './logic/round';
import { TierBadge } from './parts';

/** What a playing phone sends (net.sendState) while someone may be watching. Never `undefined` inside. */
export interface LiveView {
  q: string; // the open question (questionKey), '' = none
  draft: string;
  message: string;
  shown?: { i: number; typed: string; tier: TierOrMiss; p: number; timedOut: boolean }; // the answer card, until Next
}

export function Watch({ c, net, rows, prompts, rules, shared }: {
  c: KrillionContent; net: RoundNet; rows: PlayerRow[]; prompts: BankPrompt[]; rules: Rules; shared: Record<string, unknown>;
}) {
  const [states, setStates] = useState<Record<string, unknown>>({});
  const [picked, setPicked] = useState('');
  const teamId = net.me.teamId;
  useEffect(() => net.onStates(teamId, setStates), [net, teamId]);

  const liveOf = (id: string) => states[id] as LiveView | undefined;
  const list = rows
    .filter((r) => r.id !== net.me.id && r.connected && (r.status === 'playing' || liveOf(r.id)?.shown))
    .sort((a, b) => a.name.localeCompare(b.name));
  const who = list.find((r) => r.id === picked) ?? list[0];
  if (!who) return null;

  const live = liveOf(who.id);
  const card = live?.shown;
  const index = card ? card.i : nextPrompt(who.record, rules);
  const prompt = index != null ? prompts[index]?.prompt : undefined;
  const qKey = index != null ? questionKey(who.record, rules, index) : '';
  const secs = Math.ceil(questionLeftMs(shared[startKey(who.id)] as QuestionStart | undefined, qKey, net.roundElapsedMs(), c.questionMs) / 1000);
  const now = live && live.q === qKey ? live : null; // typing from an older question does not count

  return (
    <div className="bk-card" style={{ display: 'grid', gap: 8, borderColor: '#ffd76a' }}>
      <div style={{ fontWeight: 900 }}>{c.text.watching} {who.name} · ⭐ {who.points}/{c.passPoints}</div>
      {list.length > 1 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {list.map((r) => (
            <button key={r.id} type="button" className={r.id === who.id ? undefined : 'secondary'} aria-pressed={r.id === who.id}
              onClick={() => setPicked(r.id)} style={{ fontSize: 16, padding: '4px 12px' }}>{r.id === who.id ? '👀 ' : ''}{r.name}</button>
          ))}
        </div>
      )}
      {prompt && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 900, lineHeight: 1.2 }}>
          <span style={{ flex: 1 }}><span aria-hidden>{prompt.emoji} </span>{prompt.prompt}</span>
          {!card && <span style={{ flex: 'none', fontSize: 22 }}>{secs <= 10 ? '⏰' : '⏱'}{secs}{c.text.secondsLeft}</span>}
        </div>
      )}
      {card ? (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 20, fontWeight: 900, overflowWrap: 'anywhere' }}>{card.timedOut ? c.text.questionTimeUp : `“${card.typed}”`}</div>
          <TierBadge c={c} tier={card.tier} /> <strong>+{card.p} {c.text.pts}</strong>
        </div>
      ) : (
        <>
          <div aria-label={`${who.name}: ${now?.draft ?? ''}`} style={{ background: '#fff', color: now?.draft ? '#111' : '#666', borderRadius: 12, padding: '10px 12px', fontSize: 18, minHeight: 48, boxSizing: 'border-box', overflowWrap: 'anywhere' }}>
            {now?.draft || c.text.notTyped}
          </div>
          {now?.message && <div style={{ fontWeight: 900, overflowWrap: 'anywhere' }}>{now.message}</div>}
        </>
      )}
    </div>
  );
}
