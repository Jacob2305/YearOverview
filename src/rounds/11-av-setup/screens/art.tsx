// Original drawings (SVG): participants' camera scenes, our camera picture
// (or a drawn church room if the photo is missing).
import { useState } from 'react';
import type { SceneKind } from '../content';

const box = { width: '100%', height: '100%', display: 'block' } as const;

/** A participant's camera: a simple, silly drawing. */
export function Scene({ kind }: { kind: SceneKind }) {
  return (
    <svg viewBox="0 0 100 75" preserveAspectRatio="xMidYMid slice" style={box} aria-hidden>
      {kind === 'ceiling' && (<>
        <rect width="100" height="75" fill="#efe6d6" />
        <rect x="0" y="0" width="100" height="10" fill="#d9ccb5" />
        <circle cx="50" cy="38" r="12" fill="#fff7c2" stroke="#c9b98f" strokeWidth="2" />
        <path d="M0 70 L100 62" stroke="#d9ccb5" strokeWidth="3" />
      </>)}
      {kind === 'forehead' && (<>
        <rect width="100" height="75" fill="#a7c7e7" />
        <ellipse cx="50" cy="80" rx="48" ry="45" fill="#e8b48a" />
        <path d="M5 45 Q50 20 95 45 L95 0 L5 0 Z" fill="#4a3426" />
        <path d="M30 70 Q38 64 46 70 M56 70 Q64 64 72 70" stroke="#4a3426" strokeWidth="3" fill="none" />
      </>)}
      {kind === 'thumb' && (<>
        <rect width="100" height="75" fill="#5a4a40" />
        <ellipse cx="55" cy="45" rx="50" ry="40" fill="#d99a7a" />
        <ellipse cx="62" cy="30" rx="16" ry="11" fill="#f0c4ad" />
      </>)}
      {kind === 'cooking' && (<>
        <rect width="100" height="75" fill="#f6e3c5" />
        <rect x="0" y="50" width="100" height="25" fill="#9b6b43" />
        <ellipse cx="40" cy="50" rx="22" ry="7" fill="#333" />
        <rect x="58" y="46" width="30" height="4" rx="2" fill="#333" />
        <path d="M30 40 q4 -8 0 -14 M40 40 q4 -8 0 -14 M50 40 q4 -8 0 -14" stroke="#bbb" strokeWidth="2.5" fill="none" />
        <circle cx="80" cy="22" r="9" fill="#e8b48a" /><rect x="72" y="31" width="16" height="20" rx="5" fill="#e8505b" />
      </>)}
      {kind === 'cat' && (<>
        <rect width="100" height="75" fill="#cfe8d6" />
        <ellipse cx="50" cy="62" rx="30" ry="18" fill="#f0a35e" />
        <circle cx="50" cy="38" r="18" fill="#f0a35e" />
        <path d="M35 28 L38 12 L46 24 Z M65 28 L62 12 L54 24 Z" fill="#f0a35e" />
        <circle cx="43" cy="37" r="3" fill="#222" /><circle cx="57" cy="37" r="3" fill="#222" />
        <path d="M46 45 Q50 49 54 45" stroke="#222" strokeWidth="2" fill="none" />
      </>)}
      {kind === 'fan' && (<>
        <rect width="100" height="75" fill="#f3efe7" />
        <g className="av-spin" style={{ transformOrigin: '50px 38px' }}>
          <rect x="47" y="8" width="6" height="30" rx="3" fill="#8a6a4a" />
          <rect x="47" y="38" width="6" height="30" rx="3" fill="#8a6a4a" />
          <rect x="20" y="35" width="30" height="6" rx="3" fill="#8a6a4a" />
          <rect x="50" y="35" width="30" height="6" rx="3" fill="#8a6a4a" />
        </g>
        <circle cx="50" cy="38" r="6" fill="#555" />
      </>)}
      {kind === 'car' && (<>
        <rect width="100" height="75" fill="#bfd9f2" />
        <rect x="0" y="40" width="100" height="35" fill="#444" />
        <rect x="10" y="10" width="40" height="50" rx="10" fill="#6b6b6b" />
        <rect x="16" y="2" width="28" height="14" rx="6" fill="#7b7b7b" />
        <path d="M60 75 L70 40 L80 75" stroke="#222" strokeWidth="5" fill="none" />
      </>)}
      {kind === 'dark' && <rect width="100" height="75" fill="#222" />}
    </svg>
  );
}

/** A drawn church room: the stand-in when the owner's photo is missing. */
export function ChurchRoom() {
  return (
    <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" style={box} role="img" aria-label="A cartoon church room">
      <rect width="160" height="100" fill="#f4e6cf" />
      <rect x="0" y="70" width="160" height="30" fill="#b07a4f" />
      <path d="M62 70 L62 30 L80 14 L98 30 L98 70 Z" fill="#fff8ea" stroke="#8a5a3a" strokeWidth="2" />
      <rect x="77" y="22" width="6" height="22" fill="#8a5a3a" /><rect x="71" y="28" width="18" height="6" fill="#8a5a3a" />
      <rect x="10" y="18" width="22" height="32" rx="11" fill="#9fd0ff" stroke="#8a5a3a" strokeWidth="2" />
      <rect x="128" y="18" width="22" height="32" rx="11" fill="#ffd76a" stroke="#8a5a3a" strokeWidth="2" />
      {[0, 1, 2].map((r) => (
        <g key={r}>
          <rect x={8} y={74 + r * 9} width={56} height={6} rx={2} fill="#7a4c2c" />
          <rect x={96} y={74 + r * 9} width={56} height={6} rx={2} fill="#7a4c2c" />
        </g>
      ))}
      <rect x="70" y="58" width="20" height="14" fill="#7a4c2c" />
      <text x="80" y="96" textAnchor="middle" fontSize="7" fill="#fff" fontWeight="bold">CBM</text>
    </svg>
  );
}

/** Our camera: the owner's photo, or the drawn room if it is missing. */
export function CameraPicture({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) return <ChurchRoom />;
  return <img src={src} alt={alt} onError={() => setFailed(true)} style={{ ...box, objectFit: 'cover' }} draggable={false} />;
}
