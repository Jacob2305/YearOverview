// "⏭ Skip section": the 👑 leader's button at the top of the screen during an event
// (drawn by the core, screens/player/PlayerRound.tsx). A round with sections calls
// useSkipSection to say what a skip does right now (for the WHOLE team). When it says
// nothing (last section, or a round without sections), the button ends the event with
// the points so far.
import { createContext, useContext, useEffect, useRef } from 'react';

export interface SkipSection { label?: string; run: () => void }

export const SkipSectionContext = createContext<(s: SkipSection | null) => void>(() => {});

/** `on` = there is a next section to skip to. `label` replaces the button's usual text. */
export function useSkipSection(on: boolean, run: () => void, label?: string) {
  const set = useContext(SkipSectionContext);
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    if (!on) return;
    set({ label, run: () => latest.current() });
    return () => set(null);
  }, [on, label, set]);
}
