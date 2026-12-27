// Hikers: a coloured circle with a dark outline, an animal icon and a first
// name (never colour alone). Each hiker is drawn once to a hidden canvas and
// stamped. Deaths are silly: squashed flat, launched off screen, turned
// into a bush, dropped down a hole, eaten, splashed.

export type HikerDeath =
  | 'squash' | 'launch' | 'bush' | 'fall' | 'eaten' | 'bonk' | 'away' | 'stall' | 'practice' | 'shot' | 'yank'
  | 'whack' | 'roll' | 'spike' | 'splash' | 'sky' | 'bang' | 'cannon' | 'pancake' | 'restTree';

export interface HikerLook {
  color: string;
  icon: string;
  name: string;
  isMe: boolean;
}

const R = 13; // body radius (world units)
const RES = 2.5;
const NAME_PX = 16;
const FONT = '800 16px system-ui, -apple-system, "Segoe UI", sans-serif';
const EMOJI_FONT = '17px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

export interface HikerSprite { body: HTMLCanvasElement; name: HTMLCanvasElement; nameW: number }

export function makeHikerSprite(l: HikerLook, ink: string): HikerSprite {
  // Body + icon.
  const body = document.createElement('canvas');
  body.width = body.height = Math.ceil((R * 2 + 8) * RES);
  let g = body.getContext('2d')!;
  g.scale(RES, RES);
  const c = R + 4;
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath(); g.arc(c + 2, c + 2, R, 0, Math.PI * 2); g.fill();
  g.fillStyle = l.color;
  g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fill();
  // Dark outline so it reads on bright grass; my own hiker gets a white ring inside it.
  g.lineWidth = l.isMe ? 5 : 3;
  g.strokeStyle = ink;
  g.stroke();
  if (l.isMe) {
    g.lineWidth = 2.5;
    g.strokeStyle = '#fff';
    g.beginPath(); g.arc(c, c, R - 2.5, 0, Math.PI * 2); g.stroke();
  }
  g.font = EMOJI_FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(l.icon, c, c + 1);

  // Name pill.
  const name = document.createElement('canvas');
  g = name.getContext('2d')!;
  g.font = FONT;
  const nameW = Math.ceil(g.measureText(l.name).width) + 12;
  name.width = Math.ceil(nameW * RES);
  name.height = Math.ceil((NAME_PX + 8) * RES);
  g = name.getContext('2d')!;
  g.scale(RES, RES);
  g.fillStyle = l.isMe ? '#ffd166' : 'rgba(255,255,255,0.92)';
  g.strokeStyle = ink;
  g.lineWidth = 2;
  g.beginPath();
  if (g.roundRect) g.roundRect(1, 1, nameW - 2, NAME_PX + 6, 8);
  else g.rect(1, 1, nameW - 2, NAME_PX + 6);
  g.fill();
  g.stroke();
  g.fillStyle = ink;
  g.font = FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(l.name, nameW / 2, (NAME_PX + 8) / 2 + 0.5);
  return { body, name, nameW };
}

export interface HikerPose {
  x: number;
  y: number;
  alive: boolean;
  moving: boolean;
  kind: HikerDeath | null;
  deadMs: number; // how long ago it died
  faded?: boolean; // away / not heard from
}

/** Draw a hiker whose feet are at world (x, y). */
export function drawHiker(g: CanvasRenderingContext2D, s: HikerSprite, p: HikerPose, now: number) {
  const size = R * 2 + 8;
  const X = p.x, Y = -p.y;
  if (p.alive) {
    const bob = p.moving ? Math.abs(Math.sin(now / 90)) * 3 : 0;
    g.save();
    if (p.faded) g.globalAlpha = 0.45;
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.beginPath(); g.ellipse(X, Y, R, R * 0.4, 0, 0, Math.PI * 2); g.fill();
    g.drawImage(s.body, X - size / 2, Y - R * 2 - 4 - bob, size, size);
    g.drawImage(s.name, X - s.nameW / 2, Y - R * 2 - NAME_PX - 14 - bob, s.nameW, NAME_PX + 8);
    g.restore();
    return;
  }
  const t = Math.max(0, p.deadMs) / 1000;
  const raw = p.kind ?? 'squash';
  // Some deaths share an animation.
  const kind = raw === 'roll' || raw === 'sky' || raw === 'pancake' || raw === 'restTree' ? 'squash' : raw === 'whack' || raw === 'spike' || raw === 'cannon' ? 'launch' : raw === 'bang' ? 'shot' : raw;
  g.save();
  if (kind === 'splash') {
    if (t < 1.2) {
      // Sinks with a ring of ripples.
      const sc = Math.max(0, 1 - t / 0.5);
      g.translate(X, Y - R);
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = 3;
      g.globalAlpha = Math.max(0, 1 - t / 1.2);
      g.beginPath(); g.ellipse(0, R, 10 + t * 30, 4 + t * 10, 0, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
      if (sc > 0) { g.scale(sc, sc); g.drawImage(s.body, -size / 2, -size / 2, size, size); }
    }
  } else if (kind === 'squash') {
    if (t < 2.2) {
      g.globalAlpha = Math.max(0, 1 - Math.max(0, t - 1.6) / 0.6);
      g.translate(X, Y);
      g.scale(1.7, 0.28);
      g.drawImage(s.body, -size / 2, -size + 4, size, size);
    }
  } else if (kind === 'launch' || kind === 'bonk' || kind === 'practice' || kind === 'shot' || kind === 'yank') {
    if (t < 1.6) {
      const k = kind === 'practice' ? 0.35 : 1;
      g.translate(X + 160 * t * k, Y - (520 * t - 200 * t * t) * k);
      g.rotate(t * 14);
      g.drawImage(s.body, -size / 2, -size / 2, size, size);
    }
  } else if (kind === 'bush' || kind === 'stall') {
    if (t < 3) {
      const grow = Math.min(1, t / 0.3);
      g.globalAlpha = Math.max(0, 1 - Math.max(0, t - 2.4) / 0.6);
      g.translate(X, Y);
      g.fillStyle = '#3f8f4a';
      for (const [bx, by, br] of [[-9, -10, 11], [9, -10, 11], [0, -20, 12], [0, -8, 13]]) {
        g.beginPath(); g.arc(bx * grow, by * grow, br * grow, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#fff';
      for (const ex of [-5, 5]) { g.beginPath(); g.arc(ex, -15, 3.2 * grow, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#000';
      for (const ex of [-5, 5]) { g.beginPath(); g.arc(ex, -14.5, 1.5 * grow, 0, Math.PI * 2); g.fill(); }
      g.drawImage(s.name, -s.nameW / 2, -48, s.nameW, NAME_PX + 8);
    }
  } else if (kind === 'fall' || kind === 'eaten') {
    const dur = kind === 'eaten' ? 0.35 : 0.8;
    if (t < dur) {
      const sc = 1 - t / dur;
      g.translate(X, Y - R);
      g.rotate(t * 10);
      g.scale(sc, sc);
      g.drawImage(s.body, -size / 2, -size / 2, size, size);
    }
  } else if (t < 2) {
    // away: fades out with a "z z z"
    g.globalAlpha = 1 - t / 2;
    g.drawImage(s.body, X - size / 2, Y - R * 2 - 4, size, size);
    g.fillStyle = '#fff';
    g.font = FONT;
    g.textAlign = 'center';
    g.fillText('z z z', X + 14, Y - 40 - t * 20);
  }
  g.restore();
}

/** A small grave marker where someone died: the team's only memory of what is where. */
export function drawGrave(g: CanvasRenderingContext2D, x: number, y: number, old: boolean, stone: string, ink: string) {
  const X = x, Y = -y;
  g.save();
  g.globalAlpha = old ? 0.5 : 0.95;
  g.fillStyle = 'rgba(0,0,0,0.2)';
  g.beginPath(); g.ellipse(X + 2, Y, 10, 4, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = stone;
  g.strokeStyle = ink;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(X - 8, Y);
  g.lineTo(X - 8, Y - 12);
  g.arc(X, Y - 12, 8, Math.PI, 0);
  g.lineTo(X + 8, Y);
  g.closePath();
  g.fill();
  g.stroke();
  // A carved cross line.
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(X, Y - 17); g.lineTo(X, Y - 6);
  g.moveTo(X - 3.5, Y - 13); g.lineTo(X + 3.5, Y - 13);
  g.stroke();
  g.restore();
}
