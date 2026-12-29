// Turns what is on this phone's screen into HTML text (for spectators).
// Works for every round without the rounds knowing: it copies the page, puts
// typed text and scroll positions in it, and swaps each <canvas> for a picture.
// Anything marked data-private, and password / email boxes, are blanked out;
// data-not-shared is left out.

export const SCROLL_ATTR = 'data-scroll-at';

const scratch = typeof document === 'undefined' ? null : document.createElement('canvas');

/** A canvas as a picture, at its size on the screen (not the sharper real size) to keep it small. */
function canvasImage(live: HTMLCanvasElement): HTMLImageElement {
  const img = document.createElement('img');
  for (const a of Array.from(live.attributes)) if (a.name !== 'width' && a.name !== 'height') img.setAttribute(a.name, a.value);
  const w = live.offsetWidth, h = live.offsetHeight;
  img.style.width = `${w}px`;
  img.style.height = `${h}px`;
  img.style.boxSizing = 'border-box';
  if (!scratch || !w || !h || !live.width || !live.height) return img;
  scratch.width = w;
  scratch.height = h;
  const ctx = scratch.getContext('2d');
  if (!ctx) return img;
  const big = w * h > 40_000; // the game itself: a jpeg. Small icons: a png, they can be see-through.
  if (big) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
  try {
    ctx.drawImage(live, 0, 0, w, h);
    img.src = big ? scratch.toDataURL('image/jpeg', 0.55) : scratch.toDataURL('image/png');
  } catch { /* a canvas we may not read: leave it empty */ }
  return img;
}

/** `scrolled` = the elements that may be scrolled (collected from scroll events, see share.ts). */
export function captureScreen(body: HTMLElement, scrolled: Set<Element>): string {
  const copy = body.cloneNode(true) as HTMLElement;
  // Same order in both lists, so index i is the same element. Replace only after the walk.
  const live = body.querySelectorAll<HTMLElement>('*');
  const twin = copy.querySelectorAll<HTMLElement>('*');
  const after: (() => void)[] = [];
  live.forEach((el, i) => {
    const c = twin[i];
    if (el instanceof HTMLCanvasElement) after.push(() => c.replaceWith(canvasImage(el)));
    else if (el instanceof HTMLInputElement) {
      const secret = el.type === 'password' || el.type === 'email';
      if (el.type === 'checkbox' || el.type === 'radio') c.toggleAttribute('checked', el.checked);
      else c.setAttribute('value', secret ? '' : el.value);
    } else if (el instanceof HTMLTextAreaElement) c.textContent = el.value;
    else if (el instanceof HTMLOptionElement) c.toggleAttribute('selected', el.selected);
    else if (el.tagName === 'SCRIPT' || el.tagName === 'IFRAME') after.push(() => c.remove());
    if (el.hasAttribute('data-not-shared')) after.push(() => c.remove());
    if (el.hasAttribute('data-private')) after.push(() => { c.textContent = '•••'; });
    if (scrolled.has(el) && (el.scrollTop || el.scrollLeft)) c.setAttribute(SCROLL_ATTR, `${Math.round(el.scrollLeft)},${Math.round(el.scrollTop)}`);
  });
  after.forEach((f) => f());
  return copy.innerHTML;
}
