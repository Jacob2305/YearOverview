// Original icons, drawn with canvas paths. Each is centred on (x, y) and
// fits a box of size s. Requests and tools all have different SHAPES, so
// they can be told apart without colour.
export type IconName =
  | 'drop' | 'fly' | 'swarm' | 'weed' // what trees ask for
  | 'seed' | 'can' | 'swatter' | 'spray' | 'glove' // tools
  | 'apple' | 'soil';

const INK = '#3b2a20';

function outline(ctx: CanvasRenderingContext2D, s: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, s * 0.06);
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
}

export function drawIcon(ctx: CanvasRenderingContext2D, name: IconName, x: number, y: number, s: number, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  switch (name) {
    case 'drop': {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.46);
      ctx.bezierCurveTo(s * 0.18, -s * 0.2, s * 0.36, 0, s * 0.34, s * 0.16);
      ctx.arc(0, s * 0.14, s * 0.34, 0.06, Math.PI - 0.06);
      ctx.bezierCurveTo(-s * 0.36, 0, -s * 0.18, -s * 0.2, 0, -s * 0.46);
      ctx.closePath();
      outline(ctx, s, '#3aa0ff');
      ellipse(ctx, -s * 0.12, s * 0.08, s * 0.06, s * 0.11, 0.3);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      break;
    }
    case 'fly': {
      const flap = Math.sin(t * 40) * 0.35;
      ellipse(ctx, -s * 0.2, -s * 0.18, s * 0.2, s * 0.12, -0.5 + flap);
      outline(ctx, s * 0.7, 'rgba(220,240,255,0.95)');
      ellipse(ctx, s * 0.2, -s * 0.18, s * 0.2, s * 0.12, 0.5 - flap);
      outline(ctx, s * 0.7, 'rgba(220,240,255,0.95)');
      ellipse(ctx, 0, s * 0.08, s * 0.22, s * 0.28);
      outline(ctx, s, '#4a4a55');
      // Stripes
      ctx.strokeStyle = '#2a2a30';
      ctx.lineWidth = s * 0.05;
      for (const yy of [0.12, 0.24]) { ctx.beginPath(); ctx.moveTo(-s * 0.18, s * yy); ctx.lineTo(s * 0.18, s * yy); ctx.stroke(); }
      // Big silly eyes
      for (const sx of [-1, 1]) {
        ellipse(ctx, sx * s * 0.1, -s * 0.1, s * 0.1, s * 0.1);
        outline(ctx, s * 0.6, '#ff6b5e');
        ellipse(ctx, sx * s * 0.08, -s * 0.11, s * 0.035, s * 0.035);
        ctx.fillStyle = INK;
        ctx.fill();
      }
      break;
    }
    case 'swarm': {
      // A grey cloud full of tiny bugs.
      ctx.beginPath();
      const blobs: [number, number, number][] = [[-0.22, 0.05, 0.22], [0, -0.12, 0.26], [0.22, 0.04, 0.22], [0, 0.14, 0.24]];
      for (const [bx, by, br] of blobs) { ctx.moveTo((bx + br) * s, by * s); ctx.arc(bx * s, by * s, br * s, 0, Math.PI * 2); }
      ctx.fillStyle = 'rgba(150,150,160,0.85)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
      ctx.setLineDash([s * 0.08, s * 0.07]);
      ctx.lineWidth = Math.max(1.5, s * 0.05);
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#1e1e24';
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4 + t * (k % 2 ? 6 : -5);
        const r = s * (0.08 + 0.26 * ((k * 37) % 10) / 10);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.8, s * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'weed': {
      // Three spiky blades.
      const blade = (bx: number, h: number, lean: number) => {
        ctx.beginPath();
        ctx.moveTo((bx - 0.11) * s, s * 0.42);
        ctx.lineTo((bx - 0.05 + lean * 0.5) * s, (0.42 - h * 0.5) * s);
        ctx.lineTo((bx - 0.12 + lean * 0.6) * s, (0.42 - h * 0.55) * s);
        ctx.lineTo((bx + lean) * s, (0.42 - h) * s);
        ctx.lineTo((bx + 0.06 + lean * 0.5) * s, (0.42 - h * 0.45) * s);
        ctx.lineTo((bx + 0.12 + lean * 0.4) * s, (0.42 - h * 0.5) * s);
        ctx.lineTo((bx + 0.11) * s, s * 0.42);
        ctx.closePath();
        outline(ctx, s * 0.8, '#3c9a2f');
      };
      blade(-0.22, 0.6, -0.12);
      blade(0.22, 0.65, 0.12);
      blade(0, 0.85, 0);
      break;
    }
    case 'seed': {
      ellipse(ctx, 0, s * 0.08, s * 0.24, s * 0.32);
      outline(ctx, s, '#a8703f');
      ellipse(ctx, -s * 0.07, s * 0.05, s * 0.05, s * 0.16, 0.2);
      ctx.fillStyle = '#d9a06a';
      ctx.fill();
      // Little sprout on top
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.22);
      ctx.quadraticCurveTo(s * 0.02, -s * 0.34, 0, -s * 0.4);
      ctx.lineWidth = s * 0.06;
      ctx.strokeStyle = '#2f7a26';
      ctx.stroke();
      ellipse(ctx, s * 0.12, -s * 0.38, s * 0.12, s * 0.06, -0.4);
      outline(ctx, s * 0.6, '#6fd05a');
      break;
    }
    case 'can': {
      // Watering can: body, spout, handle, and a drop falling.
      ctx.beginPath();
      ctx.moveTo(s * 0.12, s * 0.02);
      ctx.lineTo(s * 0.44, -s * 0.24);
      ctx.lineTo(s * 0.48, -s * 0.16);
      ctx.lineTo(s * 0.16, s * 0.14);
      ctx.closePath();
      outline(ctx, s * 0.8, '#59b3c9');
      ctx.beginPath();
      ctx.arc(-s * 0.12, -s * 0.08, s * 0.2, Math.PI, 0);
      ctx.lineWidth = s * 0.08;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-s * 0.36, -s * 0.08, s * 0.5, s * 0.42, s * 0.08);
      outline(ctx, s, '#59b3c9');
      ellipse(ctx, s * 0.44, s * 0.08, s * 0.05, s * 0.08);
      ctx.fillStyle = '#3aa0ff';
      ctx.fill();
      break;
    }
    case 'swatter': {
      ctx.rotate(-0.5);
      ctx.beginPath();
      ctx.moveTo(0, s * 0.02);
      ctx.lineTo(0, s * 0.48);
      ctx.lineWidth = s * 0.1;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-s * 0.24, -s * 0.46, s * 0.48, s * 0.48, s * 0.06);
      outline(ctx, s, '#ff7a59');
      ctx.strokeStyle = 'rgba(59,42,32,0.55)';
      ctx.lineWidth = s * 0.03;
      for (let k = 1; k < 4; k++) {
        const d = -s * 0.24 + (k * s * 0.48) / 4;
        ctx.beginPath(); ctx.moveTo(d, -s * 0.44); ctx.lineTo(d, 0); ctx.stroke();
        const e = -s * 0.46 + (k * s * 0.48) / 4;
        ctx.beginPath(); ctx.moveTo(-s * 0.22, e); ctx.lineTo(s * 0.22, e); ctx.stroke();
      }
      break;
    }
    case 'spray': {
      // Spray bottle with a mist puff.
      ctx.beginPath();
      ctx.roundRect(-s * 0.2, -s * 0.06, s * 0.34, s * 0.5, s * 0.08);
      outline(ctx, s, '#b98ce8');
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, -s * 0.06);
      ctx.lineTo(-s * 0.1, -s * 0.26);
      ctx.lineTo(s * 0.18, -s * 0.26);
      ctx.lineTo(s * 0.18, -s * 0.16);
      ctx.lineTo(s * 0.06, -s * 0.12);
      ctx.lineTo(s * 0.06, -s * 0.06);
      ctx.closePath();
      outline(ctx, s * 0.8, '#ffffff');
      ctx.beginPath();
      ctx.moveTo(-s * 0.06, -s * 0.16);
      ctx.lineTo(-s * 0.18, -s * 0.02);
      ctx.lineWidth = s * 0.06;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#b98ce8';
      for (const [mx, my, mr] of [[0.3, -0.3, 0.05], [0.4, -0.2, 0.04], [0.38, -0.38, 0.04], [0.46, -0.3, 0.03]]) {
        ctx.beginPath(); ctx.arc(mx * s, my * s, mr * s, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'glove': {
      // A chunky garden glove: palm, thumb, cuff.
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, s * 0.22);
      ctx.lineTo(-s * 0.24, -s * 0.12);
      ctx.quadraticCurveTo(-s * 0.24, -s * 0.42, -s * 0.12, -s * 0.42);
      ctx.lineTo(-s * 0.12, -s * 0.18);
      ctx.quadraticCurveTo(-s * 0.04, -s * 0.48, s * 0.06, -s * 0.44);
      ctx.quadraticCurveTo(s * 0.16, -s * 0.46, s * 0.2, -s * 0.36);
      ctx.lineTo(s * 0.2, -s * 0.05);
      ctx.quadraticCurveTo(s * 0.36, -s * 0.2, s * 0.42, -s * 0.06);
      ctx.quadraticCurveTo(s * 0.32, s * 0.12, s * 0.18, s * 0.22);
      ctx.closePath();
      outline(ctx, s, '#ffc93c');
      ctx.beginPath();
      ctx.roundRect(-s * 0.24, s * 0.2, s * 0.46, s * 0.2, s * 0.05);
      outline(ctx, s, '#43a37b');
      break;
    }
    case 'soil': {
      // An empty plot of dirt with a dashed "plant here" square.
      ctx.beginPath();
      ctx.roundRect(-s * 0.44, -s * 0.44, s * 0.88, s * 0.88, s * 0.14);
      outline(ctx, s, '#a8703f');
      ctx.setLineDash([s * 0.08, s * 0.08]);
      ctx.beginPath();
      ctx.roundRect(-s * 0.26, -s * 0.26, s * 0.52, s * 0.52, s * 0.08);
      ctx.lineWidth = Math.max(1, s * 0.04);
      ctx.strokeStyle = '#fff3d6';
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case 'apple': {
      ellipse(ctx, 0, s * 0.06, s * 0.36, s * 0.34);
      outline(ctx, s, '#ef3b3b');
      ellipse(ctx, -s * 0.13, -s * 0.04, s * 0.07, s * 0.1, 0.4);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.24);
      ctx.lineTo(s * 0.03, -s * 0.4);
      ctx.lineWidth = s * 0.06;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ellipse(ctx, s * 0.14, -s * 0.34, s * 0.11, s * 0.06, -0.4);
      outline(ctx, s * 0.6, '#5cc04a');
      break;
    }
  }
  ctx.restore();
}

/** The icon for each tool button. */
export const TOOL_ICON = { seed: 'seed', water: 'can', swat: 'swatter', spray: 'spray', glove: 'glove' } as const;
/** The icon for each request. */
export const NEED_ICON = { water: 'drop', fly: 'fly', swarm: 'swarm', weed: 'weed' } as const;
