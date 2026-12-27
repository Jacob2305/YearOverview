// Floating joystick: it appears wherever the thumb first lands (anywhere in
// the bottom `lowerFraction` of the screen, 1 = the whole screen) and its base
// stays anchored at that spot until that same finger lifts. It does not
// follow the thumb and never jumps to a corner. Movement = how far the thumb
// is from the anchor, clamped to the ring's radius.
// Multi-touch safe: only the finger that started it moves it; other fingers
// are ignored until it lifts.
// Output: x (right +) and y (UP the screen +), each -1..1. The game ignores
// it while walking is not allowed (dead, paused), but the stick stays held, so
// you keep walking right after a respawn without lifting your thumb.

export interface Stick {
  x: number;
  y: number;
  active: boolean;
  // Where to draw it, in CSS px inside the element.
  baseX: number;
  baseY: number;
  knobX: number;
  knobY: number;
  radius: number;
  everUsed: boolean;
}

export function attachJoystick(
  el: HTMLElement,
  opts: { radius: number; deadZone: number; lowerFraction: number },
): { stick: Stick; destroy: () => void } {
  const stick: Stick = { x: 0, y: 0, active: false, baseX: 0, baseY: 0, knobX: 0, knobY: 0, radius: opts.radius, everUsed: false };
  let pointerId: number | null = null;

  const local = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, h: r.height };
  };
  const release = () => {
    pointerId = null;
    stick.active = false;
    stick.x = 0;
    stick.y = 0;
  };

  const down = (e: PointerEvent) => {
    if (pointerId !== null) return; // a second finger: ignored
    if ((e.target as Element | null)?.closest?.('button, a, input, select, label')) return;
    const p = local(e);
    if (p.y < p.h * (1 - opts.lowerFraction)) return;
    pointerId = e.pointerId;
    try { el.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    stick.active = true;
    stick.everUsed = true;
    stick.baseX = stick.knobX = p.x;
    stick.baseY = stick.knobY = p.y;
    stick.x = stick.y = 0;
    e.preventDefault();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    const p = local(e);
    // The base stays where the thumb first landed. The knob follows the
    // thumb but stops at the edge of the ring.
    const dx = p.x - stick.baseX, dy = p.y - stick.baseY;
    const d = Math.hypot(dx, dy);
    const k = d > opts.radius ? opts.radius / d : 1;
    stick.knobX = stick.baseX + dx * k;
    stick.knobY = stick.baseY + dy * k;
    const m = Math.min(1, d / opts.radius);
    if (m < opts.deadZone) { stick.x = 0; stick.y = 0; return; }
    const a = Math.atan2(dy, dx);
    const s = (m - opts.deadZone) / (1 - opts.deadZone);
    stick.x = Math.cos(a) * s;
    stick.y = -Math.sin(a) * s;
  };
  const up = (e: PointerEvent) => { if (e.pointerId === pointerId) release(); };
  const noTouchDefault = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
  const noMenu = (e: Event) => e.preventDefault();

  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
  // No scrolling, pull-to-refresh or double-tap zoom on the game area.
  el.addEventListener('touchmove', noTouchDefault, { passive: false });
  el.addEventListener('contextmenu', noMenu);

  return {
    stick,
    destroy() {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('lostpointercapture', up);
      el.removeEventListener('touchmove', noTouchDefault);
      el.removeEventListener('contextmenu', noMenu);
    },
  };
}
