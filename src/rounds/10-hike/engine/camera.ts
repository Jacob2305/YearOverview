// Camera: follows a point smoothly in both directions (the trail winds).

export interface Camera {
  x: number; // world point shown at (w/2, anchor)
  y: number;
  k: number; // CSS pixels per world unit
  w: number; // screen size in CSS pixels
  h: number;
  anchor: number; // screen y (CSS px) where camera.y is drawn: below the middle, to see ahead
}

export function makeCamera(): Camera {
  return { x: 0, y: 0, k: 1, w: 375, h: 600, anchor: 360 };
}

/** Show viewWidth world units across (but at least minHeight top to bottom). */
export function fitCamera(cam: Camera, w: number, h: number, viewWidth: number, minHeight: number) {
  cam.w = w;
  cam.h = h;
  cam.k = Math.min(w / viewWidth, h / minHeight);
  cam.anchor = h * 0.6;
}

/** Glide towards (tx, ty). Jumps straight there if it is far away (respawn). */
export function followCamera(cam: Camera, tx: number, ty: number, dtMs: number) {
  if (Math.hypot(tx - cam.x, ty - cam.y) > 700) {
    cam.x = tx;
    cam.y = ty;
    return;
  }
  const f = 1 - Math.exp(-dtMs / 110);
  cam.x += (tx - cam.x) * f;
  cam.y += (ty - cam.y) * f;
}

/** World box on screen. */
export function visibleRange(cam: Camera) {
  return {
    left: cam.x - cam.w / 2 / cam.k,
    right: cam.x + cam.w / 2 / cam.k,
    top: cam.y + cam.anchor / cam.k,
    bottom: cam.y - (cam.h - cam.anchor) / cam.k,
  };
}

/** Screen (CSS px) position of a world point. */
export function toScreen(cam: Camera, x: number, y: number) {
  return { x: cam.w / 2 + (x - cam.x) * cam.k, y: cam.anchor + (cam.y - y) * cam.k };
}
