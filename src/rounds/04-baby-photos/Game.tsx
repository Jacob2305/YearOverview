import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import type { RoundProps } from '../types';
import type { BabyPhotosContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { makeRng } from '../../ui/rng';
import { useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';

// Numbered badges so pairs never rely on color alone (the badge is already a circle).
const badge = (n: number) => String(n);

// One screen of pairs. All numbers are indexes into content.people.
interface PairSet {
  babies: number[]; // left column order
  persons: number[]; // right column order
}

interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  baby: number;
}

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<BabyPhotosContent>) {
  const people = content.people;
  const total = Math.max(1, people.length);
  const perScreen = Math.max(1, content.perScreen);

  // ---- build the sets once, all seeded so every team sees the same game ----
  const { sets, accessoryOf } = useMemo(() => {
    const rng = makeRng(seed + ':baby-photos');
    const order = rng.shuffle(people.map((_, i) => i));
    const sets: PairSet[] = [];
    const accessoryOf: Record<number, string> = {};
    for (let i = 0; i < order.length; i += perScreen) {
      const chunk = order.slice(i, i + perScreen);
      sets.push({ babies: rng.shuffle(chunk), persons: rng.shuffle(chunk) });
      // Different accessory for each person in this set (baby + grown-up share it).
      const acc = rng.shuffle(content.accessories);
      chunk.forEach((p, k) => (accessoryOf[p] = acc[k % Math.max(1, acc.length)] ?? ''));
    }
    return { sets, accessoryOf };
  }, [seed, people, perScreen, content.accessories]);

  const [setIdx, setSetIdx] = useState(0);
  const [pairs, setPairs] = useState<Record<number, number>>({}); // baby -> person
  const [selected, setSelected] = useState<number | null>(null); // selected baby
  const [checked, setChecked] = useState(false);
  const [correctTotal, setCorrectTotal] = useState(0); // from checked sets
  const [finished, setFinished] = useState(false);

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  const set = sets[setIdx] ?? { babies: [], persons: [] };
  const isLastSet = setIdx >= sets.length - 1;
  const allPaired = set.babies.length > 0 && set.babies.every((b) => pairs[b] !== undefined);
  const locked = paused || finished || checked;
  const babyNumber = (b: number) => set.babies.indexOf(b) + 1;
  const babyOnPerson = (p: number) => {
    const b = set.babies.find((x) => pairs[x] === p);
    return b === undefined ? null : b;
  };

  // Correct pairs in the current (not yet checked) set give partial credit at time-up.
  const liveCorrect = checked ? 0 : set.babies.filter((b) => pairs[b] === b).length;
  const score = (extra = 0) => Math.round((100 * Math.min(total, correctTotal + extra)) / total);
  const checkedCount = sets.slice(0, setIdx).reduce((n, s) => n + s.babies.length, 0) + (checked ? set.babies.length : 0);

  useEffect(() => {
    reportProgress((100 * checkedCount) / total);
  }, [checkedCount, total]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- time's up: report what we have so far ----
  useTimeUp(timeLeftMs, () => {
    setFinished(true);
    const c = Math.min(total, correctTotal + liveCorrect);
    finish({ score: score(liveCorrect), detail: `${c} of ${people.length} correct` });
  });

  // ---- pairing ----
  const pair = (b: number, p: number) => {
    setPairs((old) => {
      const next: Record<number, number> = {};
      for (const [k, v] of Object.entries(old)) if (v !== p) next[Number(k)] = v; // a person holds one baby
      next[b] = p;
      return next;
    });
    setSelected(null);
  };

  const tapPerson = (p: number) => {
    if (locked) return;
    if (selected !== null) pair(selected, p);
    else {
      // Tapping a paired person with nothing selected un-pairs them.
      const b = babyOnPerson(p);
      if (b !== null)
        setPairs((old) => {
          const next = { ...old };
          delete next[b];
          return next;
        });
    }
  };

  const check = () => {
    if (!allPaired || locked) return;
    const right = set.babies.filter((b) => pairs[b] === b).length;
    const newTotal = correctTotal + right;
    setCorrectTotal(newTotal);
    setChecked(true);
    setSelected(null);
    if (isLastSet) {
      // Everything done early: report now, keep the ✓/✗ marks visible.
      setFinished(true);
      finish({ score: Math.round((100 * newTotal) / total), detail: `${newTotal} of ${people.length} correct` });
    }
  };

  const nextSet = () => {
    if (paused || !checked || isLastSet) return;
    setSetIdx((i) => i + 1);
    setPairs({});
    setChecked(false);
    setSelected(null);
  };

  // ---- drag a baby onto a person (a short press counts as a tap) ----
  const areaRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ baby: number; x0: number; y0: number; moved: boolean } | null>(null);
  const [ghost, setGhost] = useState<{ baby: number; x: number; y: number } | null>(null);

  const toLocal = (e: PointerEvent) => {
    const r = areaRef.current?.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
  };
  const onBabyDown = (b: number) => (e: PointerEvent<HTMLDivElement>) => {
    if (locked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { baby: b, x0: e.clientX, y0: e.clientY, moved: false };
  };
  const onBabyMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || locked) return;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 10) d.moved = true;
    if (d.moved) setGhost({ baby: d.baby, ...toLocal(e) });
  };
  const onBabyUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    setGhost(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!d || locked) return;
    if (d.moved) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-person]');
      const p = el ? Number(el.getAttribute('data-person')) : NaN;
      if (!Number.isNaN(p)) pair(d.baby, p);
    } else {
      setSelected((s) => (s === d.baby ? null : d.baby));
    }
  };
  const onBabyCancel = () => {
    drag.current = null;
    setGhost(null);
  };

  // ---- connector lines between paired cards (measured after layout) ----
  const babyEls = useRef<Record<number, HTMLDivElement | null>>({});
  const personEls = useRef<Record<number, HTMLDivElement | null>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [layoutTick, setLayoutTick] = useState(0);
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLayoutTick((n) => n + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const area = areaRef.current?.getBoundingClientRect();
    if (!area) return;
    const out: Line[] = [];
    for (const b of set.babies) {
      const p = pairs[b];
      const be = babyEls.current[b];
      const pe = p === undefined ? null : personEls.current[p];
      if (!be || !pe) continue;
      const br = be.getBoundingClientRect();
      const pr = pe.getBoundingClientRect();
      out.push({
        x1: br.right - area.left,
        y1: br.top + br.height / 2 - area.top,
        x2: pr.left - area.left,
        y2: pr.top + pr.height / 2 - area.top,
        baby: b,
      });
    }
    setLines(out);
  }, [pairs, setIdx, layoutTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- drawing ----
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;
  const shownScore = score(0);
  const setRight = set.babies.filter((b) => pairs[b] === b).length;

  return (
    <GameSurface style={{ background: 'linear-gradient(var(--bg), #ffe1ee)', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      {/* HUD */}
      <div style={styles.hud}>
        <div style={styles.hudRow}>
          <span style={styles.chip}>⭐ Score {shownScore}</span>
          <span style={styles.chip}>
            {content.setText} {Math.min(setIdx + 1, sets.length)} / {sets.length}
          </span>
        </div>
        <div style={styles.timerTrack} aria-label="time left">
          <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
        </div>
      </div>

      <div style={styles.body}>
        <div style={styles.headers}>
          <span>👶 {content.leftHeader}</span>
          <span>🙂 {content.rightHeader}</span>
        </div>

        {/* Pairing area */}
        <div ref={areaRef} style={{ ...styles.area, gridTemplateRows: `repeat(${set.babies.length || 1}, minmax(0, 1fr))` }}>
          {set.babies.map((b, row) => {
            const p = set.persons[row];
            const n = row + 1; // baby number = left position
            const paired = pairs[b] !== undefined;
            const onP = babyOnPerson(p);
            const isSel = selected === b;
            const personOk = onP === p;
            return [
              // Baby card (left)
              <div
                key={'b' + b}
                ref={(el) => {
                  babyEls.current[b] = el;
                }}
                style={{
                  ...styles.card,
                  gridColumn: 1,
                  gridRow: row + 1,
                  touchAction: 'none',
                  outline: isSel ? '4px dashed var(--road)' : 'none',
                  outlineOffset: 2,
                  transform: isSel ? 'scale(1.04)' : undefined,
                  opacity: ghost?.baby === b ? 0.5 : 1,
                  cursor: locked ? 'default' : 'grab',
                }}
                onPointerDown={onBabyDown(b)}
                onPointerMove={onBabyMove}
                onPointerUp={onBabyUp}
                onPointerCancel={onBabyCancel}
              >
                <Photo
                  src={people[b].babyPhoto}
                  alt={`${content.babyLabel} #${n}`}
                  fallback={<Placeholder face="👶" accessory={accessoryOf[b]} />}
                />
                <div style={styles.label}>
                  {content.babyLabel} #{n}
                </div>
                <span style={{ ...styles.badge, background: paired ? 'var(--sun)' : 'var(--card)' }}>{badge(n)}</span>
                {isSel && <span style={styles.selTag}>👉</span>}
              </div>,

              // Person card (right) — data-person lets drag-drop find it
              <div
                key={'p' + p}
                data-person={p}
                ref={(el) => {
                  personEls.current[p] = el;
                }}
                style={{
                  ...styles.card,
                  gridColumn: 2,
                  gridRow: row + 1,
                  outline: selected !== null && !locked ? '3px dashed var(--accent)' : 'none',
                  outlineOffset: 2,
                  cursor: locked ? 'default' : 'pointer',
                }}
                onClick={() => tapPerson(p)}
              >
                <Photo
                  src={people[p].nowPhoto}
                  alt={people[p].name}
                  fallback={<Placeholder face="🙂" accessory={accessoryOf[p]} />}
                />
                <div style={styles.label}>{people[p].name}</div>
                {onP !== null && <span style={{ ...styles.badge, background: 'var(--sun)' }}>{badge(babyNumber(onP))}</span>}
                {checked && (
                  <div style={{ ...styles.mark, background: personOk ? 'var(--good)' : 'var(--bad)' }}>
                    {personOk ? '✓' : '✗'}
                    {!personOk && <span style={styles.wasText}>was {badge(babyNumber(p))}</span>}
                  </div>
                )}
              </div>,
            ];
          })}

          {/* Connector lines (decoration; badges carry the meaning) */}
          <svg style={styles.svg} width="100%" height="100%">
            {lines.map((l) => {
              const ok = pairs[l.baby] === l.baby;
              return (
                <line
                  key={l.baby}
                  x1={l.x1}
                  y1={l.y1}
                  x2={l.x2}
                  y2={l.y2}
                  stroke={checked ? (ok ? 'var(--good)' : 'var(--bad)') : 'var(--ink)'}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeDasharray={checked && !ok ? '6 6' : undefined}
                />
              );
            })}
          </svg>

          {/* Floating baby while dragging */}
          {ghost && (
            <div style={{ ...styles.ghost, transform: `translate(${ghost.x - 30}px, ${ghost.y - 30}px)` }}>
              {people[ghost.baby].babyPhoto ? '👶' : accessoryOf[ghost.baby] || '👶'}
              <span style={styles.ghostNum}>{badge(babyNumber(ghost.baby))}</span>
            </div>
          )}
        </div>

        {/* Bottom bar */}
        <div style={styles.bottom}>
          {!checked && (
            <button onClick={check} disabled={!allPaired || locked} style={{ width: '100%' }}>
              {allPaired ? content.checkText : `🔒 ${content.pairAllText}`}
            </button>
          )}
          {checked && !finished && (
            <button onClick={nextSet} disabled={paused} style={{ width: '100%', background: 'var(--accent)' }}>
              {setRight} / {set.babies.length} {content.correctText} &nbsp; {content.nextText}
            </button>
          )}
          {finished && (
            <div className="card" style={styles.doneBar}>
              🎉 {content.doneText} {Math.min(total, correctTotal + liveCorrect)} / {people.length} {content.correctText}
            </div>
          )}
        </div>
      </div>
    </GameSurface>
  );
}

// Shows a photo, or the fallback when the path is empty or fails to load.
function Photo({ src, alt, fallback }: { src: string; alt: string; fallback: ReactNode }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) return <div style={styles.photoBox}>{fallback}</div>;
  return (
    <div style={styles.photoBox}>
      <img src={src} alt={alt} draggable={false} onError={() => setFailed(true)} style={styles.img} />
    </div>
  );
}

// Emoji placeholder: a face wearing a silly accessory.
function Placeholder({ face, accessory }: { face: string; accessory: string }) {
  return (
    <div style={styles.placeholder}>
      <span style={{ fontSize: 'min(11vw, 44px)', lineHeight: 1 }}>{face}</span>
      <span style={styles.accessory}>{accessory}</span>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  // HUD and body stay phone-width (max 560px, centred) on a big screen.
  hud: { position: 'absolute', top: 0, left: 0, right: 0, maxWidth: 560, margin: '0 auto', padding: '10px 12px 8px', zIndex: 2, pointerEvents: 'none' },
  hudRow: { display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  chip: {
    background: 'var(--card)',
    border: '3px solid var(--ink)',
    borderRadius: 999,
    padding: '4px 12px',
    fontSize: 18,
    fontWeight: 800,
    boxShadow: '0 3px 0 var(--ink)',
  },
  timerTrack: { height: 14, border: '3px solid var(--ink)', borderRadius: 999, background: 'var(--card)', overflow: 'hidden' },
  timerFill: { height: '100%', background: 'var(--sun)', transformOrigin: 'left center', transition: 'transform 0.25s linear' },
  body: {
    position: 'absolute',
    inset: 0,
    maxWidth: 560,
    margin: '0 auto',
    paddingTop: 78,
    paddingBottom: 'env(safe-area-inset-bottom)',
    display: 'flex',
    flexDirection: 'column',
  },
  headers: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    columnGap: 36,
    padding: '0 12px 4px',
    fontWeight: 900,
    fontSize: 16,
    textAlign: 'center',
  },
  area: {
    position: 'relative',
    flex: 1,
    minHeight: 0,
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    columnGap: 36,
    rowGap: 10,
    padding: '4px 12px',
  },
  card: {
    position: 'relative',
    minHeight: 0,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    background: 'var(--card)',
    border: '3px solid var(--ink)',
    borderRadius: 14,
    boxShadow: '0 4px 0 var(--ink)',
    padding: 4,
    zIndex: 1,
    transition: 'transform 0.12s',
    userSelect: 'none',
  },
  photoBox: { flex: 1, minHeight: 0, width: '100%', borderRadius: 10, overflow: 'hidden', background: '#fff7ec' },
  img: { width: '100%', height: '100%', objectFit: 'cover', display: 'block', pointerEvents: 'none' },
  placeholder: { position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  accessory: { position: 'absolute', top: '6%', right: '10%', fontSize: 'min(8vw, 30px)', lineHeight: 1 },
  label: {
    fontSize: 16,
    fontWeight: 800,
    lineHeight: 1.15,
    textAlign: 'center',
    padding: '2px 2px 0',
    width: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  badge: {
    position: 'absolute',
    top: -8,
    left: -8,
    width: 32,
    height: 32,
    borderRadius: '50%',
    border: '3px solid var(--ink)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 20,
    fontWeight: 900,
    lineHeight: 1,
  },
  selTag: { position: 'absolute', right: -14, top: '40%', fontSize: 22 },
  mark: {
    position: 'absolute',
    top: -8,
    right: -8,
    minWidth: 34,
    height: 34,
    padding: '0 6px',
    borderRadius: 999,
    border: '3px solid var(--ink)',
    color: '#fff',
    fontSize: 20,
    fontWeight: 900,
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    justifyContent: 'center',
  },
  wasText: { fontSize: 16 },
  svg: { position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0, overflow: 'visible' },
  ghost: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 60,
    height: 60,
    borderRadius: '50%',
    background: 'var(--card)',
    border: '3px solid var(--ink)',
    boxShadow: '0 4px 0 var(--ink)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 30,
    zIndex: 5,
    pointerEvents: 'none',
  },
  ghostNum: { position: 'absolute', bottom: -6, right: -6, fontSize: 18, fontWeight: 900, background: 'var(--sun)', borderRadius: '50%', border: '2px solid var(--ink)', width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  bottom: { padding: '8px 12px 12px' },
  doneBar: { textAlign: 'center', fontSize: 20, fontWeight: 900, padding: 10 },
};
