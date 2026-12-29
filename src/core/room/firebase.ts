// Firebase setup. In `npm run dev` this talks to the local emulator;
// in production it uses the VITE_FIREBASE_* values from .env.local.
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence, connectAuthEmulator, inMemoryPersistence, initializeAuth, type Auth,
} from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, type Database } from 'firebase/database';

const useEmulator = import.meta.env.DEV && import.meta.env.VITE_USE_EMULATOR !== 'false';

const config = useEmulator
  ? {
      apiKey: 'demo-key',
      projectId: 'demo-cbm-youth',
      databaseURL: 'https://demo-cbm-youth-default-rtdb.firebaseio.com',
    }
  : {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    };

export interface Fb { app: FirebaseApp; auth: Auth; db: Database }
const cache = new Map<string, Fb>();

/**
 * Get a Firebase connection. The default one remembers the signed-in
 * (anonymous) user across refreshes. Named `isolated` ones are only used by
 * dev tools to fake several players in one browser tab.
 */
export function getFb(name = '[DEFAULT]', isolated = false): Fb {
  const cached = cache.get(name);
  if (cached) return cached;
  const app = getApps().some((a) => a.name === name) ? getApp(name) : initializeApp(config, name);
  const auth = initializeAuth(app, { persistence: isolated ? inMemoryPersistence : browserLocalPersistence });
  const db = getDatabase(app);
  if (useEmulator) {
    // Use the page's hostname so phones on the same Wi-Fi reach the laptop's emulator.
    const host = window.location.hostname;
    // Other ports (only needed if 9000/9099 are taken): VITE_DB_PORT, VITE_AUTH_PORT.
    connectAuthEmulator(auth, `http://${host}:${import.meta.env.VITE_AUTH_PORT || 9099}`, { disableWarnings: true });
    connectDatabaseEmulator(db, host, Number(import.meta.env.VITE_DB_PORT || 9000));
  }
  const fb = { app, auth, db };
  cache.set(name, fb);
  return fb;
}
