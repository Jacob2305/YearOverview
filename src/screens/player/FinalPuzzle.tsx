// Final puzzle: drag the letter tiles to unscramble the final word.
// Any teammate can solve it on their own phone; the first one counts for the team.
import { useEffect, useRef, useState } from 'react';
import { gameConfig } from '../../config/game.config';
import { submitFinal, type Fb, type Room } from '../../core/room';
import { lettersSoFar, type PlannedRound } from '../../core/plan';
import { Center, Countdown } from '../shared';
import { GameSurface } from '../../ui/GameSurface';

const COLS = 4;

export function FinalPuzzle({ fb, code, uid, room, plan, teamId, timeLeftMs }: {
  fb: Fb; code: string; uid: string; room: Room; plan: PlannedRound[]; teamId: string; timeLeftMs: number;
}) {
  const word = gameConfig.final.word.toUpperCase();
  const [tiles, setTiles] = useState<string[]>(() => lettersSoFar(plan, 'final', 0).map((l) => l.toUpperCase()));
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ index: number; dx: number; dy: number } | null>(null);
  const start = useRef({ x: 0, y: 0, moved: false });
  const gridRef = useRef<HTMLDivElement>(null);
  const solvedByTeam = !!room.final[teamId];
  const solvedHere = tiles.join('') === word;

  useEffect(() => {
    if (solvedHere && !solvedByTeam) submitFinal(fb.db, code, teamId, uid).catch(() => {});
  }, [solvedHere, solvedByTeam, fb.db, code, teamId, uid]);

  const swap = (a: number, b: number) => {
    if (a === b) return;
    setTiles((t) => {
      const next = [...t];
      [next[a], next[b]] = [next[b], next[a]];
      return next;
    });
  };

  const onDown = (i: number) => (e: React.PointerEvent) => {
    if (solvedByTeam) return;
    gridRef.current?.setPointerCapture(e.pointerId); // grid gets all moves until release
    start.current = { x: e.clientX, y: e.clientY, moved: false };
    setDrag({ index: i, dx: 0, dy: 0 });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    if (Math.hypot(dx, dy) > 8) start.current.moved = true;
    setDrag({ ...drag, dx, dy });
  };
  const onUp = (e: React.PointerEvent) => {
    if (!drag) return;
    const from = drag.index;
    setDrag(null);
    if (!start.current.moved) {
      // Tap: select, then tap another tile to swap.
      if (selected === null) setSelected(from);
      else { swap(selected, from); setSelected(null); }
      return;
    }
    // Drop: find the slot under the finger.
    const el = document.elementsFromPoint(e.clientX, e.clientY).find((n) => (n as HTMLElement).dataset?.slot != null) as HTMLElement | undefined;
    if (el) swap(from, Number(el.dataset.slot));
    setSelected(null);
  };

  if (tiles.length === 0) return <Center><p>No letters were handed out. Check game.config.ts.</p></Center>;

  return (
    <div style={{ position: 'relative', height: '100%', minHeight: 520 }}>
      <GameSurface>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: 16, height: '100%' }}>
          <h2 style={{ margin: 0 }}>🧩 Unscramble the word!</h2>
          <Countdown ms={timeLeftMs} size={28} />
          <p style={{ margin: 0, textAlign: 'center' }}>
            Drag tiles to swap them (or tap two tiles). Work it out together!
          </p>
          <div
            ref={gridRef}
            style={{ display: 'grid', gridTemplateColumns: `repeat(${COLS}, 72px)`, gap: 10, touchAction: 'none' }}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => setDrag(null)}
          >
            {tiles.map((l, i) => {
              const isDrag = drag?.index === i;
              const correct = solvedByTeam || solvedHere;
              return (
                <div key={i} data-slot={i} style={{ width: 72, height: 72, borderRadius: 14, background: '#0001', border: '3px dashed #0003' }}>
                  <div
                    onPointerDown={onDown(i)}
                    style={{
                      width: 72, height: 72, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 40, fontWeight: 900, borderRadius: 14, border: '3px solid var(--ink)',
                      background: correct ? 'var(--good)' : selected === i ? 'var(--accent)' : 'var(--sun)',
                      color: correct ? '#fff' : 'var(--ink)',
                      boxShadow: '0 4px 0 var(--ink)',
                      transform: isDrag ? `translate(${drag.dx}px, ${drag.dy}px) scale(1.1)` : selected === i ? 'translateY(-6px)' : undefined,
                      pointerEvents: isDrag ? 'none' : undefined,
                      position: 'relative', zIndex: isDrag ? 5 : 1,
                      outline: selected === i ? '4px solid var(--ink)' : undefined,
                    }}
                  >
                    {l}
                  </div>
                </div>
              );
            })}
          </div>
          {(solvedByTeam || solvedHere) && (
            <div className="card pop" style={{ textAlign: 'center', fontSize: 22, fontWeight: 900 }}>
              🎉 Your team solved it!
              <div style={{ fontSize: 16, fontWeight: 600 }}>Keep it secret until the big reveal 🤫</div>
            </div>
          )}
        </div>
      </GameSurface>
    </div>
  );
}
