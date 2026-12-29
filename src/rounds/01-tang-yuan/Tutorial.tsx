// Before the real kitchen opens: a one-screen picture how-to, a practice
// kitchen (on this phone only: not shared, no score) and a "waiting for your
// team" card.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { TangYuanContent } from './content';
import { createFakeNet } from '../../ui/fakeNet';
import { INK, Pic, clock, pics } from './Hud';
import { KitchenScreen } from './KitchenScreen';
import { nextStep, type Guide } from './logic/guide';
import { practiceContent } from './logic/practice';
import type { RecipeId } from './logic/types';

const LETTER: Record<RecipeId, string> = { bean: 'b', sesame: 's', double: 'd' };

const arrow = <span style={{ fontSize: 20, fontWeight: 900 }}>→</span>;
const plus = <span style={{ fontSize: 20, fontWeight: 900 }}>+</span>;
const slash = <span style={{ fontSize: 20, fontWeight: 900 }}>/</span>;
function Row({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ display: 'flex', alignItems: 'center', gap: 4, ...style }}>{children}</div>;
}

const page: CSSProperties = {
  position: 'absolute', inset: 0, zIndex: 30, background: '#fff6e6', display: 'flex', flexDirection: 'column',
  // Side padding keeps the page about 520px wide, centred, on a big screen.
  padding: '10px max(12px, calc((100% - 520px) / 2)) calc(10px + env(safe-area-inset-bottom))', gap: 8, fontSize: 16,
};
// The pictures scroll on very short phones; the buttons below always show.
const scroll: CSSProperties = { flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 };
const stepCard: CSSProperties = {
  background: '#fffdf6', border: `3px solid ${INK}`, borderRadius: 12, padding: '2px 8px', display: 'flex', alignItems: 'center', gap: 8,
};
const num = (n: number) => (
  <span style={{ flex: 'none', width: 28, height: 28, borderRadius: '50%', background: INK, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 900 }}>{n}</span>
);
const chip: CSSProperties = { border: `2px solid ${INK}`, borderRadius: 999, padding: '2px 8px', background: '#fff', fontWeight: 800, whiteSpace: 'nowrap' };

/** "Kitchen opens in 0:52" at the bottom of the how-to. */
function OpensIn({ content, secondsLeft }: { content: TangYuanContent; secondsLeft: number | null }) {
  if (secondsLeft == null) return <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 16 }}>{content.howTo.noLimit}</div>;
  return (
    <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 16 }}>
      {content.howTo.opensIn} <span style={{ fontSize: 20 }}>{clock(secondsLeft)}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------

/** The how-to: one screen, a picture strip with a few words per step. */
export function HowTo({ content: c, secondsLeft, onPractice, onSkip }: {
  content: TangYuanContent; secondsLeft: number | null; onPractice: () => void; onSkip: () => void;
}) {
  const h = c.howTo;
  const P = 38;
  const n = c.text.names;
  // One picture row per step, in the same order as content.howTo.steps.
  const strips: ReactNode[] = [
    <><Pic draw={pics.rawDough} size={P} title={n.rawDough} />{arrow}<Pic draw={pics.tile('K')} size={P} title="kneading board" /><span style={{ fontSize: 22 }}>{c.text.workIcons.knead}</span></>,
    <><Pic draw={pics.rawBeans} size={P} title={n.rawBeans} />{arrow}<Pic draw={pics.tile('M')} size={P} title="mashing table" /><span style={{ fontSize: 22 }}>{c.text.workIcons.mash}</span></>,
    <><Pic draw={pics.kneadedDough} size={P} title={n.kneadedDough} />{plus}<Pic draw={pics.sesame} size={P} title={n.sesame} />{slash}<Pic draw={pics.beans} size={P} title={n.beans} /></>,
    <><Pic draw={pics.filled('sesame')} size={P} title={n.food} />{arrow}<Pic draw={pics.potReady} size={P} title="cooker" /></>,
    <><Pic draw={pics.plate} size={P} title={n.plate} />{arrow}<Pic draw={pics.dish('sesame')} size={P} title={n.dish} />{arrow}<Pic draw={pics.tile('O')} size={P} title="serving window" /></>,
    <><Pic draw={pics.dirty} size={P} title={n.dirtyPlate} />{arrow}<Pic draw={pics.tile('W')} size={P} title="sink" /><span style={{ fontSize: 22 }}>{c.text.workIcons.wash}</span></>,
    <>{(['sesame', 'bean', 'double'] as RecipeId[]).map((r) => <Pic key={r} draw={pics.ticket(r)} size={P} title={c.text.recipes[r]} />)}<span style={{ fontSize: 22 }}>🔁</span></>,
  ];
  return (
    <div style={page}>
      <div style={scroll}>
        <h2 style={{ margin: 0, fontSize: 22, textAlign: 'center' }}>{h.title}</h2>
        {strips.map((pictures, i) => (
          <div key={i} style={stepCard}>
            {num(i + 1)}
            <Row style={{ flex: 'none', gap: 2 }}>{pictures}</Row>
            <strong style={{ flex: 1, lineHeight: 1.15 }}>{h.steps[i]}</strong>
          </div>
        ))}
        <Row style={{ justifyContent: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span style={chip}>🕹️ {h.controls.move}</span>
          <span style={chip}>✋ {h.controls.grab}</span>
          <span style={chip}>{c.text.workIcons.knead} {h.controls.work}</span>
        </Row>
      </div>
      <OpensIn content={c} secondsLeft={secondsLeft} />
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="secondary" onClick={onSkip} style={{ minHeight: 52, fontSize: 16, flex: 1, padding: '0 6px' }}>{h.skip}</button>
        <button onClick={onPractice} style={{ minHeight: 52, fontSize: 18, flex: 1.4, padding: '0 6px' }}>{h.practice}</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function Practice({ content: c, secondsLeft, onDone, onSkip }: { content: TangYuanContent; secondsLeft: number | null; onDone: () => void; onSkip: () => void }) {
  const pc = useMemo(() => practiceContent(c), [c]);
  const recipe = c.practice.recipe;
  const plan = LETTER[recipe].repeat(4);
  // A kitchen only on this phone: a fake net with just me, and a local clock.
  const local = useMemo(() => {
    const start = performance.now();
    const clk = () => performance.now() - start;
    const fake = createFakeNet({ teams: [{ id: 'practice', name: 'Practice', color: '#e8505b', symbol: '●', members: [{ id: 'me', name: 'You', connected: true }] }] });
    fake.setClock(clk);
    return { net: fake.netFor('me'), clock: clk };
  }, []);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [done, setDone] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const lastGuide = useRef('');
  const doneSeen = useRef(false);

  const guideFor = (v: Parameters<typeof nextStep>[0]) => {
    const g = nextStep(v, 'me', recipe);
    if (g.step === 'done' && !doneSeen.current) { doneSeen.current = true; setTimeout(() => setDone(true), 0); }
    const k = `${g.step}|${g.tile}`;
    if (k !== lastGuide.current) { lastGuide.current = k; setTimeout(() => setGuide(g), 0); }
    return g.tile;
  };
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => doneRef.current(), 1600);
    return () => clearTimeout(t);
  }, [done]);

  const h = c.howTo;
  const stage = guide?.stage ?? 0;
  const top = (
    <div style={{ padding: '4px 6px', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', gap: 4 }}>
        {h.stepLabels.map((label, i) => (
          <div key={label} style={{
            flex: 1, textAlign: 'center', fontSize: 16, fontWeight: 800, borderRadius: 8, padding: '2px 0',
            border: `2px solid ${INK}`, background: i < stage ? '#bfe8c9' : i === stage ? '#ffd23f' : '#f3ead8',
          }}>{i < stage ? '✓' : i + 1} {label}</div>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 44 }}>
        <span style={{ fontSize: 22 }}>{guide?.work ? c.text.workIcons[guide.step === 'mash' ? 'mash' : guide.step === 'wash' ? 'wash' : 'knead'] : guide?.step === 'wait' || guide?.step === 'waitDirty' ? '⏳' : '👉'}</span>
        <strong style={{ flex: 1, fontSize: 16, lineHeight: 1.2 }}>{guide ? h.practiceSteps[guide.step as keyof typeof h.practiceSteps] ?? '' : ''}</strong>
        {secondsLeft != null && <span style={{ fontSize: 16, fontWeight: 800, whiteSpace: 'nowrap' }}>⏱️ {clock(secondsLeft)}</span>}
      </div>
    </div>
  );
  const overlay = (
    <>
      <div style={{ position: 'absolute', top: 'calc(50% - 10px)', left: 0, right: 0, textAlign: 'center', zIndex: 25, pointerEvents: 'none' }}>
        {done && <div className="ty-pop card" style={{ display: 'inline-block', fontSize: 20, fontWeight: 900 }}>🎉 {h.done}</div>}
      </div>
    </>
  );
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <KitchenScreen
        content={pc} net={local.net} seed="practice" kitchenMs={3_600_000} plan={plan}
        clock={local.clock} players={() => 1} guide={guideFor}
        top={(
          <div>
            {/* Title + Skip up here, so the button never covers the kitchen. */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '2px 6px 0' }}>
              <div style={{ flex: 1, fontWeight: 900, fontSize: 16, lineHeight: 1.15 }}>{h.practiceTitle.replace('{recipe}', h.practiceNames[recipe])}</div>
              <button className="secondary" onClick={onSkip} style={{ minHeight: 48, fontSize: 16, padding: '0 10px', boxShadow: 'none', flex: 'none' }}>{h.skip}</button>
            </div>
            {top}
          </div>
        )}
        overlay={overlay}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------

/** Over the real kitchen until it opens. */
export function Waiting({ content: c, practiced, ready, total, secondsLeft, noLimit, starting }: {
  content: TangYuanContent; practiced: boolean; ready: number; total: number; secondsLeft: number; noLimit?: boolean; starting: boolean;
}) {
  const h = c.howTo;
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 30, background: 'rgba(255,246,230,0.93)', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 16 }}>
      <div className="card" style={{ maxWidth: 330, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 18 }}>
        {practiced && <div style={{ fontWeight: 900, fontSize: 20 }}>🎉 {h.done}</div>}
        {starting ? (
          <>
            <div style={{ fontWeight: 800 }}>{h.startingIn}</div>
            <div style={{ fontSize: 56, fontWeight: 900, lineHeight: 1 }}>{Math.max(1, secondsLeft)}</div>
          </>
        ) : (
          <>
            <div style={{ fontWeight: 800 }}>{h.waiting}</div>
            <div>{h.teamReady.replace('{n}', String(ready)).replace('{total}', String(total))}</div>
            {noLimit
              ? <div>{h.opensWhenReady}</div>
              : <div>{h.opensIn} <strong style={{ fontSize: 22 }}>{clock(secondsLeft)}</strong></div>}
          </>
        )}
        <Row style={{ justifyContent: 'center', gap: 2 }}>
          <Pic draw={pics.tile('K')} size={30} />{arrow}<Pic draw={pics.filled('double')} size={30} />{arrow}<Pic draw={pics.pot} size={30} />{arrow}<Pic draw={pics.tile('O')} size={30} />{arrow}<Pic draw={pics.tile('W')} size={30} />
        </Row>
      </div>
    </div>
  );
}
