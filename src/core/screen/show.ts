// The spectator's side: puts another phone's HTML into a sealed iframe.
// The iframe is sandboxed without allow-scripts, so nothing in the HTML can
// run, whatever the other phone sent. Only what changed is touched, so
// pictures do not flicker and animations keep going.
import { SCROLL_ATTR } from './capture';

/** Same-site pictures and styles only; no scripts, no other sites. */
export const FRAME_DOC = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'"></head><body></body></html>`;

/** Copy this page's styles (every phone has the same ones) into the iframe. */
export function copyStyles(doc: Document) {
  doc.head.querySelectorAll('[data-copied]').forEach((x) => x.remove());
  document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((s) => {
    const c = doc.importNode(s, true) as HTMLElement;
    c.setAttribute('data-copied', '');
    doc.head.appendChild(c);
  });
  doc.documentElement.style.cssText = document.documentElement.style.cssText;
  doc.body.style.cssText = document.body.style.cssText;
}

/** Make `to` look like `from`, changing as little as possible. */
function morph(to: Node, from: Node, doc: Document) {
  if (to instanceof (doc.defaultView as unknown as typeof globalThis).Element && from.nodeType === 1) {
    const a = to as Element, b = from as Element;
    for (const x of Array.from(a.attributes)) if (!b.hasAttribute(x.name)) a.removeAttribute(x.name);
    for (const x of Array.from(b.attributes)) if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value);
  } else if (to.nodeValue !== from.nodeValue) to.nodeValue = from.nodeValue;

  const want = Array.from(from.childNodes);
  want.forEach((w, i) => {
    const have = to.childNodes[i];
    if (!have) to.appendChild(doc.importNode(w, true));
    else if (have.nodeType !== w.nodeType || have.nodeName !== w.nodeName) to.replaceChild(doc.importNode(w, true), have);
    else if (!have.isEqualNode(w)) morph(have, w, doc);
  });
  while (to.childNodes.length > want.length) to.removeChild(to.lastChild!);
}

export function showScreen(doc: Document, html: string) {
  const next = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  morph(doc.body, next.body, doc);
  doc.body.querySelectorAll(`[${SCROLL_ATTR}]`).forEach((el) => {
    const [x, y] = el.getAttribute(SCROLL_ATTR)!.split(',').map(Number);
    if (Math.abs(el.scrollLeft - x) > 1 || Math.abs(el.scrollTop - y) > 1) el.scrollTo({ left: x, top: y, behavior: 'instant' });
  });
  // Autoplay is blocked in a sealed iframe: start silent videos by hand.
  doc.body.querySelectorAll('video').forEach((v) => { v.muted = true; if (v.paused) v.play().catch(() => {}); });
}
