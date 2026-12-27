// The troll's default "video": a dancing teapot in sunglasses (original art).
// If the owner put a clip in this folder (see README.md), that is shown instead.
import type { AvContent } from '../content';
import { isVideo, trollFile } from './media';

export function Teapot() {
  return (
    <svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid meet" style={{ width: '100%', height: '100%', display: 'block', background: 'repeating-conic-gradient(#ff5fa2 0 15deg, #7b2ff7 15deg 30deg)' }} aria-hidden>
      <g className="av-dance" style={{ transformOrigin: '60px 80px' }}>
        <ellipse cx="60" cy="58" rx="30" ry="24" fill="#f2f2f2" stroke="#222" strokeWidth="3" />
        <path d="M30 52 Q12 44 14 30 L22 34 Q22 44 32 46" fill="#f2f2f2" stroke="#222" strokeWidth="3" />
        <path d="M89 48 Q104 46 102 62 Q100 74 88 70" fill="none" stroke="#222" strokeWidth="5" />
        <ellipse cx="60" cy="35" rx="18" ry="5" fill="#e0e0e0" stroke="#222" strokeWidth="3" />
        <circle cx="60" cy="28" r="4" fill="#ffd76a" stroke="#222" strokeWidth="2" />
        {/* sunglasses */}
        <rect x="42" y="50" width="15" height="9" rx="3" fill="#111" />
        <rect x="63" y="50" width="15" height="9" rx="3" fill="#111" />
        <path d="M57 53 H63" stroke="#111" strokeWidth="3" />
        <path d="M50 67 Q60 74 70 67" stroke="#222" strokeWidth="3" fill="none" />
      </g>
      <text x="14" y="18" fontSize="16" className="av-note">♪</text>
      <text x="96" y="22" fontSize="18" className="av-note" style={{ animationDelay: '0.4s' }}>♫</text>
    </svg>
  );
}

/** The troll's camera: the owner's clip if there is one, else the teapot. */
export function TrollVideo({ c }: { c: AvContent }) {
  const url = trollFile(c.trollVideo);
  if (!url) return <Teapot />;
  if (isVideo(c.trollVideo)) {
    return <video src={url} autoPlay loop muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />;
  }
  return <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />;
}
