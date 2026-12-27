// Load a round's code only when it is needed, and let the app download it
// early (e.g. during the previous round's results).
//   Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
import { lazy, type ComponentType } from 'react';

export type Preloadable<P> = ComponentType<P> & { preload: () => Promise<unknown> };

export function lazyWithPreload<P>(load: () => Promise<{ default: ComponentType<P> }>): Preloadable<P> {
  let promise: Promise<{ default: ComponentType<P> }> | null = null;
  // If the download fails (bad Wi-Fi), forget it so the next try downloads again.
  const once = () => (promise ??= load().catch((e) => { promise = null; throw e; }));
  const C = lazy(once) as unknown as Preloadable<P>;
  C.preload = once;
  return C;
}
