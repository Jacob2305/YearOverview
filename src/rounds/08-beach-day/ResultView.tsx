import type { BeachDayContent } from './content';

// Shown on the host screen during results.
export function ResultView({ content }: { content: BeachDayContent }) {
  return (
    <div className="card" style={{ textAlign: 'center', fontSize: 20, fontWeight: 800 }}>
      <div style={{ fontSize: 40 }} aria-hidden>
        🧊🍉🥤
      </div>
      {content.resultLine}
    </div>
  );
}
