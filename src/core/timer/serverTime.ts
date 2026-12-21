// Shared clock: every phone uses Firebase's server time offset so
// countdowns match across devices.
import { useEffect, useState } from 'react';
import { onValue, ref, type Database } from 'firebase/database';

const offsets = new WeakMap<Database, number>();

/** Starts listening to the server offset for this database (once). */
export function watchServerOffset(db: Database) {
  if (offsets.has(db)) return;
  offsets.set(db, 0);
  onValue(ref(db, '.info/serverTimeOffset'), (snap) => offsets.set(db, Number(snap.val()) || 0));
}

export function serverNow(db: Database): number {
  return Date.now() + (offsets.get(db) ?? 0);
}

/** Re-renders every `intervalMs` and returns the current server time. */
export function useServerNow(db: Database, intervalMs = 250): number {
  const [now, setNow] = useState(() => serverNow(db));
  useEffect(() => {
    watchServerOffset(db);
    const t = setInterval(() => setNow(serverNow(db)), intervalMs);
    return () => clearInterval(t);
  }, [db, intervalMs]);
  return now;
}
