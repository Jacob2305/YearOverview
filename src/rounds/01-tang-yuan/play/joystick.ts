// Floating joystick: it appears where the thumb lands inside the start zone
// (lower left, or lower right for left-handed players) and follows that one
// finger until it lifts. Output: x (right +) and y (DOWN the screen +), -1..1.

export interface Stick {
  x: number;
  y: number;
  active: boolean;
  // Where to draw it, in CSS px inside the element.
  baseX: number;
  baseY: number;
  knobX: number;
  knobY: number;
}

export interface JoystickOptions {
  radius: number;
  deadZone: number; // 0..1
  /** May a finger at (x, y) (px inside the element) start the stick? */
  canStart: (x: number, y: number, w: number, h: number) => boolean;
}

export function attachJoystick(el: HTMLElement, opts: JoystickOptions): { stick: Stick; destroy: () => void } {
  const stick: Stick = { x: 0, y: 0, active: false, baseX: 0, baseY: 0, knobX: 0, knobY: 0 };
  let pointerId: number | null = null;

  const local = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };
  const release = () => {
    pointerId = null;
    stick.active = false;
    stick.x = 0;
    stick.y = 0;
  };
  const down = (e: PointerEvent) => {
    if (pointerId !== null) return;
    if ((e.target as Element | null)?.closest?.('button, a, input, select, label')) return;
    const p = local(e);
    if (!opts.canStart(p.x, p.y, p.w, p.h)) return;
    pointerId = e.pointerId;
    try { el.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    stick.active = true;
    stick.baseX = stick.knobX = p.x;
    stick.baseY = stick.knobY = p.y;
    stick.x = stick.y = 0;
    e.preventDefault();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    const p = local(e);
    let dx = p.x - stick.baseX;
    let dy = p.y - stick.baseY;
    const d = Math.hypot(dx, dy);
    if (d > opts.radius) {
      // Drag the base along, so turning around is quick.
      const pull = d - opts.radius;
      stick.baseX += (dx / d) * pull;
      stick.baseY += (dy / d) * pull;
      dx = p.x - stick.baseX;
      dy = p.y - stick.baseY;
    }
    stick.knobX = p.x;
    stick.knobY = p.y;
    const m = Math.min(1, Math.hypot(dx, dy) / opts.radius);
    if (m < opts.deadZone) { stick.x = 0; stick.y = 0; return; }
    const a = Math.atan2(dy, dx);
    const s = (m - opts.deadZone) / (1 - opts.deadZone);
    stick.x = Math.cos(a) * s;
    stick.y = Math.sin(a) * s;
  };
  const up = (e: PointerEvent) => { if (e.pointerId === pointerId) release(); };
  const noTouchDefault = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
  const noMenu = (e: Event) => e.preventDefault();

  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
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
