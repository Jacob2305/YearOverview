// Between turns (every phone): who's guessing, who's next, the last turn's
// words, then 3, 2, 1. The guesser taps "I'm ready" (this also asks for tilt).
import type { TorontoContent } from '../content';
import type { Card } from '../logic/cards';
import type { Word } from '../logic/words';
import { MarkButton, Recap, RemoteSwitch, Timer } from './parts';

export type Role = 'guesser' | 'judge' | 'teammate';
export type TiltStatus = 'idle' | 'asking' | 'calibrating' | 'on' | 'off';

export function Ready({
  c, words, turn, turns, leftMs, countdownMs, role, guesserName, nextName, guesserOffline,
  tapped, tilt, onReady, onSkip, prevCards, prevName, onGraceGot, remote, onRemote,
}: {
  c: TorontoContent; words: readonly Word[]; turn: number; turns: number; leftMs: number; countdownMs: number;
  role: Role; guesserName: string; nextName: string | null; guesserOffline: boolean;
  tapped: boolean; tilt: TiltStatus; onReady: () => void; onSkip: (() => void) | null;
  prevCards: readonly Card[] | null; prevName: string; onGraceGot: (() => void) | null;
  remote: boolean; onRemote: (on: boolean) => void;
}) {
  const t = c.text;
  const count = leftMs <= countdownMs ? Math.ceil(leftMs / 1000) : 0;
  return (
    <>
      <div className="tr-top">
        <span>{t.turn} {turn + 1}/{turns}</span>
        <Timer leftMs={leftMs} warnSeconds={0} />
      </div>
      <div className="tr-page">
        {onGraceGot && (
          <div style={{ display: 'grid', gap: 4 }}>
            <strong>{t.lastChance}</strong>
            <MarkButton kind="g" c={c} onPress={onGraceGot} />
          </div>
        )}
        <div style={{ textAlign: 'center' }}>
          <div className="tr-big">{role === 'guesser' ? t.youGuess : `${guesserName} ${t.isGuessing}`}</div>
          {nextName && <div style={{ fontSize: 20, marginTop: 4 }}>{t.nextUp} <strong>{nextName}</strong> ({t.judgeWord})</div>}
        </div>

        {role === 'guesser' && !tapped && (
          <button onClick={onReady} style={{ fontSize: 30, minHeight: 84 }}>{t.imReady}</button>
        )}
        {role === 'guesser' && tapped && (
          <div className="tr-card" style={{ textAlign: 'center', display: 'grid', gap: 6 }}>
            <div style={{ fontSize: 22, fontWeight: 900 }}>{remote ? `📞 ${t.remoteReady}` : `🙆 ${t.forehead}`}</div>
            {!remote && tilt === 'calibrating' && <div style={{ fontSize: 20 }}>↧ {t.tiltTest}</div>}
            {!remote && tilt === 'on' && <div style={{ fontSize: 18 }}>{t.tiltWorks}</div>}
            {!remote && tilt === 'off' && <div style={{ fontSize: 18 }}>{t.tiltOff}</div>}
          </div>
        )}
        {role === 'judge' && <div className="tr-card" style={{ fontSize: 20, fontWeight: 800, textAlign: 'center' }}>⚖️ {t.youJudge}</div>}
        {role === 'teammate' && <div style={{ fontSize: 18, textAlign: 'center' }}>🗣️ {t.giveHints}</div>}

        <RemoteSwitch c={c} on={remote} onChange={onRemote} />

        {prevCards && prevCards.length > 0 && <Recap c={c} cards={prevCards} words={words} title={`${t.recapTitle} (${prevName})`} />}

        {onSkip && (
          <button className="secondary" onClick={onSkip} style={{ alignSelf: 'center', fontSize: 16, minHeight: 48 }}>
            {role === 'guesser' ? t.skipMyTurn : `${guesserName} ${t.notHere} ${t.skipTurnOf} ${guesserName}`}
          </button>
        )}
        {guesserOffline && role !== 'guesser' && !onSkip && <div style={{ opacity: 0.8, textAlign: 'center' }}>📵 {guesserName}</div>}
      </div>
      {count > 0 && <div className="tr-count" aria-live="assertive"><span key={count}>{count}</span></div>}
    </>
  );
}
