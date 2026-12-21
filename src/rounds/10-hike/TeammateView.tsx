// Teammates' phones: the full map of every maze (same seed -> same mazes).
// No live hiker position; the team has to talk!
import { useMemo, useState, type CSSProperties } from 'react';
import type { HikeContent } from './content';
import { makeAllMazes } from './maze';
import { MazeMap } from './MazeMap';

export function TeammateView({ content, seed }: { content: HikeContent; seed: string }) {
  const mazes = useMemo(() => makeAllMazes(seed, content), [seed, content]);
  const [n, setN] = useState(0);
  const m = mazes[n];

  return (
    <div style={styles.wrap}>
      <h2 style={{ fontSize: 22, textAlign: 'center' }}>{content.teammateHeadline}</h2>
      <div style={styles.hint}>{content.teammateHint}</div>

      {/* Maze tabs: tap the one your hiker is on */}
      <div style={styles.tabs}>
        {mazes.map((_, i) => (
          <button
            key={i}
            className={i === n ? undefined : 'secondary'}
            style={{ flex: 1, padding: '8px 4px' }}
            onClick={() => setN(i)}
            aria-pressed={i === n}
          >
            {i === n ? '✓ ' : ''}
            {content.mazeLabel} {i + 1}
          </button>
        ))}
      </div>

      <div className="card" style={styles.mapCard}>
        <MazeMap
          maze={m}
          startEmoji={content.startEmoji}
          goalEmoji={content.goalEmoji}
          width="100%"
          style={{ maxHeight: '58vh' }}
          showLabels
        />
      </div>

      {/* Landmark legend so everyone uses the same words */}
      <div style={styles.legend}>
        {content.landmarkEmojis.map((e, i) => (
          <span key={i} style={styles.legendItem}>
            {e} {content.landmarkNames[i]}
          </span>
        ))}
      </div>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  wrap: { padding: 12, maxWidth: 480, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 },
  hint: { textAlign: 'center', fontSize: 16, color: 'var(--muted)' },
  tabs: { display: 'flex', gap: 8 },
  mapCard: { padding: 8, display: 'flex', justifyContent: 'center' },
  legend: { display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  legendItem: {
    background: 'var(--card)',
    border: '2px solid var(--ink)',
    borderRadius: 999,
    padding: '2px 10px',
    fontSize: 16,
    fontWeight: 700,
  },
};
