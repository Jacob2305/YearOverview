// Live screens over Firebase: net/{CODE}/screens/{uid} = { key: {id, html}, patch: {id, a, z, mid}, w, h }.
// A player's phone only sends while somebody is watching it.
import { onDisconnect, onValue, ref, remove, update, type Database } from 'firebase/database';
import { captureScreen } from './capture';
import { applyPatch, makePatch } from './patch';

/** How often a watched phone looks for changes (it waits for the last send first). */
const SEND_MS = 250;
/** A fresh full copy now and then, in case one got lost (e.g. the host reset the room). */
const KEY_EVERY_MS = 15_000;
/** The rules refuse more than this. */
const MAX_HTML = 2_000_000;

const screenRef = (db: Database, code: string, uid: string) => ref(db, `net/${code}/screens/${uid}`);

/** Send this phone's screen until the returned stop function is called. */
export function shareMyScreen(db: Database, code: string, uid: string): () => void {
  const at = screenRef(db, code, uid);
  let stopped = false, busy = false;
  let last = '', key = '', keyId = 0, keyAt = 0, size = '';
  onDisconnect(at).remove().catch(() => {});

  // Which boxes are scrolled: look once, then listen.
  const scrolled = new Set<Element>();
  document.body.querySelectorAll('*').forEach((el) => { if (el.scrollTop || el.scrollLeft) scrolled.add(el); });
  const onScroll = (e: Event) => { if (e.target instanceof Element) scrolled.add(e.target); };
  document.addEventListener('scroll', onScroll, true);

  const tick = async () => {
    if (stopped || busy) return;
    busy = true;
    try {
      scrolled.forEach((el) => { if (!el.isConnected) scrolled.delete(el); });
      const html = captureScreen(document.body, scrolled);
      const w = window.innerWidth, h = window.innerHeight;
      if ((html === last && size === `${w}x${h}`) || html.length > MAX_HTML) return;
      const patch = makePatch(key, html);
      if (!key || patch.mid.length > html.length / 2 || Date.now() - keyAt > KEY_EVERY_MS) {
        const id = Date.now();
        await update(at, { key: { id, html }, patch: null, w, h });
        key = html; keyId = id; keyAt = Date.now();
      } else {
        await update(at, { patch: { id: keyId, ...patch }, w, h });
      }
      last = html;
      size = `${w}x${h}`;
    } catch (e) {
      key = ''; // start again with a full copy
      console.warn('Screen not sent', e);
    } finally {
      busy = false;
      if (stopped) clear();
    }
  };
  const clear = () => {
    remove(at).catch(() => {});
    onDisconnect(at).cancel().catch(() => {});
  };
  const timer = setInterval(tick, SEND_MS);
  tick();
  return () => {
    stopped = true;
    clearInterval(timer);
    document.removeEventListener('scroll', onScroll, true);
    if (!busy) clear();
  };
}

export interface LiveScreen { html: string; w: number; h: number }

/** Watch a player's screen. `null` = nothing there (yet). Returns unsubscribe. */
export function watchScreen(db: Database, code: string, uid: string, cb: (s: LiveScreen | null) => void): () => void {
  return onValue(screenRef(db, code, uid), (snap) => {
    const v = snap.val();
    if (typeof v?.key?.html !== 'string') return cb(null);
    // A patch for another key frame: show the key frame until the next one.
    const html = v.patch && v.patch.id === v.key.id
      ? applyPatch(v.key.html, { a: v.patch.a, z: v.patch.z, mid: v.patch.mid ?? '' })
      : v.key.html;
    cb({ html, w: Number(v.w) || 375, h: Number(v.h) || 667 });
  }, () => cb(null));
}
