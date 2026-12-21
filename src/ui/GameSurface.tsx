import { useEffect, type ReactNode, type CSSProperties } from 'react';

/**
 * Full-screen container for minigames. Blocks page scroll,
 * pull-to-refresh, double-tap zoom and text selection while mounted.
 */
export function GameSurface({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  useEffect(() => {
    document.body.classList.add('no-scroll');
    const block = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    document.addEventListener('touchmove', block, { passive: false });
    return () => {
      document.body.classList.remove('no-scroll');
      document.removeEventListener('touchmove', block);
    };
  }, []);
  return (
    <div className="game-surface" style={style}>
      {children}
    </div>
  );
}
