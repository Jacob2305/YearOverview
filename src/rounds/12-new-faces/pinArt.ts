// The bowling pin picture: the Tung Tung character cut out of the photo at
// runtime (content.pinCut.outline), no generated image files. If the photo is
// missing, drawFallbackPin draws a plain wooden pin with a 😀 face instead.
import type { NewFacesContent } from './content';

export type PinSprite = HTMLCanvasElement;

/** Outline bounding box, in the photo's pixels. */
export function outlineBox(outline: readonly [number, number][]) {
  const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Load the photo and cut the character out into a small canvas (null if the photo fails). */
export function loadPinSprite(c: NewFacesContent, heightPx = 220): Promise<PinSprite | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { outline, imageSize } = c.pinCut;
      const k = img.naturalWidth / imageSize; // in case the photo is resized
      const box = outlineBox(outline);
      const scale = heightPx / (box.h * k);
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(box.w * k * scale);
      cv.height = Math.ceil(heightPx);
      const ctx = cv.getContext('2d');
      if (!ctx) { resolve(null); return; }
      ctx.scale(scale, scale);
      ctx.beginPath();
      outline.forEach(([x, y], i) => {
        const px = (x - box.x) * k, py = (y - box.y) * k;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, -box.x * k, -box.y * k);
      resolve(cv);
    };
    img.onerror = () => resolve(null);
    img.src = c.photo;
  });
}

/** A plain wooden pin with a smiley, standing on (0, 0), `h` px tall. */
export function drawFallbackPin(ctx: CanvasRenderingContext2D, h: number) {
  const w = h * 0.36;
  ctx.fillStyle = '#d99a52';
  ctx.strokeStyle = '#5a3414';
  ctx.lineWidth = Math.max(1, h / 30);
  ctx.beginPath();
  ctx.moveTo(-w * 0.35, 0);
  ctx.quadraticCurveTo(-w * 0.6, -h * 0.35, -w * 0.25, -h * 0.6);
  ctx.quadraticCurveTo(-w * 0.55, -h, 0, -h);
  ctx.quadraticCurveTo(w * 0.55, -h, w * 0.25, -h * 0.6);
  ctx.quadraticCurveTo(w * 0.6, -h * 0.35, w * 0.35, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.font = `${Math.round(h * 0.3)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('😀', 0, -h * 0.78);
}
