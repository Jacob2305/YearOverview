// The Year Overview at the very end: one section per round in trail order
// (month, stop name, its pictures, an optional caption, every team's score and awards),
// plus an intro and an outro. Phones scroll through it (OverviewRecap); the
// host clicks through it as a big slideshow (OverviewSlideshow), one slide
// per picture (Auto goes picture by picture).
// Words and photos live in config/overview.config.ts.
import { useEffect, useState } from 'react';
import { overviewConfig, type OverviewEntry } from '../config/overview.config';
import { trackConfig } from '../config/track.config';
import type { PlannedRound } from '../core/plan';
import { activeTeamIds, countedSubs, type Room } from '../core/room';
import { SEASON } from './Track';
import { TeamBadge } from './shared';
import { PhotoViewer } from './PhotoViewer';

type Slide =
  | { kind: 'intro' }
  | { kind: 'round'; round: PlannedRound; photos: string[]; photo: number } // photo = index into photos
  | { kind: 'outro' };

/** A round's overview words and pictures (a placeholder entry if it has none). */
function entryOf(roundId: string): OverviewEntry {
  return overviewConfig.rounds[roundId] ?? { photo: `/private-photos/overview/${roundId}.jpg` };
}

/** The pictures to show for a round: its gallery, or just its one photo. */
export function eventPhotos(roundId: string): string[] {
  const e = entryOf(roundId);
  return e.gallery?.length ? e.gallery : [e.photo];
}

/** Host slideshow: one slide per picture of every main event that has pictures. */
export function overviewSlides(plan: PlannedRound[]): Slide[] {
  // Only the events that have their own pictures (owner's choice): no intro/outro,
  // nothing without a gallery in overview.config.ts (side stops too if they have one, e.g. Secret Angel).
  const rounds = plan.filter((round) => !!overviewConfig.rounds[round.slot.id]?.gallery?.length).flatMap((round) => {
    const photos = eventPhotos(round.slot.id);
    return photos.map((_, photo) => ({ kind: 'round' as const, round, photos, photo }));
  });
  return rounds;
}

/**
 * A photo, or a friendly placeholder card if the file is not there yet.
 * Phones: a 4:3 box. Big screen (`big`): fills the space its parent gives it.
 * The whole photo is always shown (no cropping: portrait photos too), on a
 * dark backdrop (blurred copy of the photo on the big screen).
 */
export function PhotoSlot({ src, big, photos }: { src: string; big?: boolean; photos?: string[] }) {
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const box: React.CSSProperties = {
    position: 'relative', width: '100%', borderRadius: 18, border: '4px solid var(--ink)', overflow: 'hidden', background: '#2b2118',
    ...(big ? { height: '100%', minHeight: 0 } : { aspectRatio: '4 / 3' }),
  };
  if (failed) {
    return (
      <div style={{ ...box, display: 'grid', placeItems: 'center', textAlign: 'center', padding: 12, background: 'repeating-linear-gradient(45deg, #f3ecff, #f3ecff 16px, #ffe9f6 16px, #ffe9f6 32px)' }}>
        <div>
          <div style={{ fontSize: big ? 72 : 44 }}>📷</div>
          <div style={{ fontWeight: 900, fontSize: big ? 30 : 18 }}>Photo coming soon</div>
          <div className="muted" style={{ fontSize: big ? 18 : 16 }}>TODO: add public{src}</div>
        </div>
      </div>
    );
  }
  const fill: React.CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' };
  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)} aria-label="Open the photo"
        style={{ ...box, padding: 0, display: 'block', cursor: 'zoom-in', boxShadow: 'none', flexShrink: 0 }}
      >
        {big && <img src={src} alt="" aria-hidden style={{ ...fill, objectFit: 'cover', filter: 'blur(28px) brightness(0.55)', transform: 'scale(1.15)' }} />}
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} style={{ ...fill, objectFit: 'contain' }} />
        <span aria-hidden style={{ position: 'absolute', right: 8, bottom: 8, background: 'rgba(0,0,0,0.55)', color: '#fff', borderRadius: 99, padding: '2px 10px', fontSize: 16, fontWeight: 800 }}>🔍</span>
      </button>
      {open && <PhotoViewer photos={photos ?? [src]} start={Math.max(0, (photos ?? [src]).indexOf(src))} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Phones: swipe sideways through a round's pictures (dots + "2 / 5" below). */
function PhotoCarousel({ photos }: { photos: string[] }) {
  const [at, setAt] = useState(0);
  if (photos.length === 1) return <PhotoSlot src={photos[0]} photos={photos} />;
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <div
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        style={{ display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory', gap: 8, scrollbarWidth: 'none', overscrollBehaviorX: 'contain' }}
        aria-label="Photos: swipe sideways"
      >
        {photos.map((src, k) => (
          <div key={k} style={{ flex: '0 0 100%', scrollSnapAlign: 'center' }}><PhotoSlot src={src} photos={photos} /></div>
        ))}
      </div>
      <div className="row" style={{ justifyContent: 'center', gap: 6 }} aria-hidden>
        {photos.map((_, k) => (
          <span key={k} style={{ width: 10, height: 10, borderRadius: 99, border: '2px solid var(--ink)', background: k === at ? 'var(--grape)' : '#fff' }} />
        ))}
        <span className="muted" style={{ fontSize: 16, marginLeft: 4 }}>📸 {at + 1} / {photos.length} · swipe</span>
      </div>
    </div>
  );
}

/** Every team's points (and best, if a replay did better) and awards for one round. */
function TeamResults({ room, roundId, big }: { room: Room; roundId: string; big?: boolean }) {
  const rows = activeTeamIds(room)
    .map((t) => {
      const sub = countedSubs(room)[roundId]?.[t];
      const saved = room.stats[roundId]?.[t];
      return { t, score: sub?.score ?? 0, best: saved?.best?.score, awards: saved?.latest?.awards ?? saved?.best?.awards ?? [] };
    })
    .sort((a, b) => b.score - a.score);
  return (
    <div style={{ display: 'grid', gap: big ? 8 : 6 }}>
      {rows.map(({ t, score, best, awards }) => (
        <div key={t} className="card" style={{ padding: big ? 10 : 8, display: 'grid', gap: 2, borderColor: room.teams[t].color }}>
          <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
            <TeamBadge team={room.teams[t]} big={big} />
            <strong style={{ fontSize: big ? 26 : 18 }}>
              {score} pts{best != null && best > score ? <span className="muted" style={{ fontSize: big ? 18 : 16 }}> (best {best})</span> : null}
            </strong>
          </div>
          {awards.map((a, k) => <div key={k} style={{ fontSize: big ? 18 : 16 }}>🏅 {a}</div>)}
        </div>
      ))}
    </div>
  );
}

/** One slide or recap section. */
function SlideBody({ slide, room, big }: { slide: Slide; room: Room; big?: boolean }) {
  if (slide.kind !== 'round') {
    const c = slide.kind === 'intro' ? overviewConfig.intro : overviewConfig.outro;
    return (
      <div style={{ display: 'grid', gap: big ? 16 : 10, textAlign: 'center', ...(big ? { height: '100%', gridTemplateRows: 'auto minmax(0, 1fr) auto' } : {}) }}>
        <div style={{ fontSize: big ? 56 : 28, fontWeight: 900, lineHeight: 1.1 }}>{slide.kind === 'intro' ? '🗓️ ' : '🙏 '}{c.title}</div>
        <PhotoSlot src={c.photo} big={big} />
        {c.caption && <div style={{ fontSize: big ? 28 : 18 }}>{c.caption}</div>}
      </div>
    );
  }
  const r = slide.round;
  const month = trackConfig.months[r.slot.id] ?? '';
  const season = SEASON[month] ?? { icon: '🏁', pill: '#9b5de5' };
  const entry = entryOf(r.slot.id);
  const pill = (
    <div className="row" style={{ gap: 10 }}>
      <span className="month-pill" style={{ background: season.pill, padding: big ? '4px 18px' : undefined, fontSize: big ? 26 : 16 }}>
        {season.icon} {month.toUpperCase()}
      </span>
      {r.slot.side && <span className="muted" style={{ fontSize: big ? 20 : 16 }}>↪ Side stop</span>}
    </div>
  );
  if (!big) {
    return (
      <div style={{ display: 'grid', gap: 8 }}>
        {pill}
        <div style={{ fontSize: 26, fontWeight: 900, lineHeight: 1.1 }}>{r.slot.stop}</div>
        <PhotoCarousel photos={slide.photos} />
        {entry.caption && <div style={{ fontSize: 18 }}>{entry.caption}</div>}
        <TeamResults room={room} roundId={r.slot.id} />
      </div>
    );
  }
  // Big screen: the picture on the left, words + photo strip + scores on the right.
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.9fr) minmax(360px, 1fr)', gap: 28, height: '100%' }}>
      <div key={slide.photo} className="pop" style={{ minHeight: 0 }}><PhotoSlot src={slide.photos[slide.photo]} photos={slide.photos} big /></div>
      <div className="no-squeeze" style={{ gap: 12, minHeight: 0, overflowY: 'auto', paddingBottom: 6 }}>
        {pill}
        <div style={{ fontSize: 48, fontWeight: 900, lineHeight: 1.05 }}>{r.slot.stop}</div>
        {entry.caption && <div style={{ fontSize: 24 }}>{entry.caption}</div>}
        {slide.photos.length > 1 && (
          <div style={{ display: 'grid', gap: 6 }}>
            <div className="eyebrow" style={{ fontSize: 18 }}>📸 Photo {slide.photo + 1} of {slide.photos.length}</div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${slide.photos.length}, minmax(0, 1fr))`, gap: 6 }}>
              {slide.photos.map((src, k) => (
                <img
                  key={k} src={src} alt="" loading="lazy" decoding="async"
                  onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
                  style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', objectPosition: entry.focus ?? overviewConfig.focus, display: 'block', borderRadius: 10, border: k === slide.photo ? '4px solid var(--grape)' : '2px solid var(--ink)', opacity: k === slide.photo ? 1 : 0.6 }}
                />
              ))}
            </div>
          </div>
        )}
        <TeamResults room={room} roundId={r.slot.id} big />
      </div>
    </div>
  );
}

/** Phones: the whole year as one long scroll. */
export function OverviewRecap({ room, plan }: { room: Room; plan: PlannedRound[] }) {
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <h2 style={{ margin: 0, textAlign: 'center' }}>📖 Year Overview</h2>
      {overviewSlides(plan).filter((sl) => sl.kind !== 'round' || sl.photo === 0).map((slide, i) => (
        <section key={i} className="card" style={{ padding: 12 }}>
          <SlideBody slide={slide} room={room} />
        </section>
      ))}
    </div>
  );
}

/** Host: one big slide at a time, with Prev / Next and an Auto switch. */
export function OverviewSlideshow({ room, plan, onExit }: { room: Room; plan: PlannedRound[]; onExit?: () => void }) {
  const slides = overviewSlides(plan);
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(false);
  const go = (d: number) => setI((n) => Math.max(0, Math.min(slides.length - 1, n + d)));

  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => setI((n) => (n + 1 < slides.length ? n + 1 : n)), overviewConfig.autoMs);
    return () => clearInterval(t);
  }, [auto, slides.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!slides.length) return <div className="card"><p>No event pictures yet.</p>{onExit && <button className="secondary" onClick={onExit}>🏆 Back to scores</button>}</div>;
  return (
    // Fills the screen under the host's top bar (made for a 16:9 TV).
    <div style={{ display: 'grid', gridTemplateRows: 'minmax(0, 1fr) auto', gap: 14, height: 'calc(100dvh - 120px)', minHeight: 480 }}>
      {/* The card only pops in for a new event; within an event just the photo changes. */}
      <div key={slides[i].kind === 'round' ? slides[i].round.slot.id : i} className="card pop" style={{ padding: 24, minHeight: 0, overflow: 'hidden' }}>
        <SlideBody slide={slides[i]} room={room} big />
      </div>
      <div className="row" style={{ justifyContent: 'center', gap: 16 }}>
        <button className="secondary" onClick={() => go(-1)} disabled={i === 0} style={{ fontSize: 24 }}>◀ Prev</button>
        <strong style={{ fontSize: 22 }}>{i + 1} / {slides.length}</strong>
        <button onClick={() => go(1)} disabled={i === slides.length - 1} style={{ fontSize: 24 }}>Next ▶</button>
        <label className="row" style={{ gap: 6, fontSize: 20, minHeight: 48 }}>
          <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
          Auto
        </label>
        {onExit && <button className="secondary" onClick={onExit}>🏆 Back to scores</button>}
      </div>
    </div>
  );
}
