import { Link } from 'react-router-dom';
import { gameConfig } from '../config/game.config';

export function Home() {
  return (
    <div className="page" style={{ textAlign: 'center', minHeight: '100dvh', display: 'grid', alignContent: 'center', gap: 28 }}>
      <div>
        <div style={{ fontSize: 72, lineHeight: 1.1 }} aria-hidden>🚐🗺️</div>
        <h1 style={{ margin: '12px 0 0' }}>{gameConfig.title}</h1>
      </div>
      <div style={{ display: 'grid', gap: 16 }}>
        <Link to="/play"><button className="big">📱 Join a game</button></Link>
        <Link to="/host"><button className="big secondary">📺 Host a game</button></Link>
        {/* TEMPORARY solo test (remove before game day) */}
        <Link to="/solo"><button className="secondary" style={{ width: '100%' }}>🎮 Solo test (no host)</button></Link>
        {import.meta.env.DEV && <Link to="/dev"><button className="secondary" style={{ width: '100%' }}>🛠️ Dev tools</button></Link>}
      </div>
    </div>
  );
}
