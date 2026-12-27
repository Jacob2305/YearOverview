import type { BeachDayContent } from './content';

// Shown on the host screen during results.
export function ResultView({ content }: { content: BeachDayContent }) {
  return (
    <div className="card" style={{ textAlign: 'center', fontSize: 'clamp(20px, 2.4vw, 34px)', fontWeight: 800 }}>
      <div style={{ fontSize: 'clamp(40px, 5vw, 72px)', lineHeight: 1.2 }} aria-hidden>
        🧊🍉🥤
      </div>
      {content.resultLine}
    </div>
  );
}
