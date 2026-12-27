// One icon as a small canvas, for React parts (tool buttons, picture guide).
import { useEffect, useRef } from 'react';
import { drawIcon, type IconName } from './icons';

export function IconCanvas({ name, size, label }: { name: IconName; size: number; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(size * dpr);
    cv.height = Math.round(size * dpr);
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawIcon(ctx, name, size / 2, size / 2, size * 0.92, 0.3);
  }, [name, size]);
  return <canvas ref={ref} role={label ? 'img' : undefined} aria-label={label} style={{ width: size, height: size, display: 'block', pointerEvents: 'none' }} />;
}
