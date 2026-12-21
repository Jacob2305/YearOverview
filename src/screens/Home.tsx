import { Link } from 'react-router-dom';
import { gameConfig } from '../config/game.config';

export function Home() {
  return (
    <div className="page" style={{ textAlign: 'center', paddingTop: 60 }}>
      <div style={{ fontSize: 64 }}>🚐🗺️</div>
      <h1>{gameConfig.title}</h1>
      <div style={{ display: 'grid', gap: 16, marginTop: 32 }}>
        <Link to="/play"><button style={{ width: '100%' }}>📱 Join a game</button></Link>
        <Link to="/host"><button className="secondary" style={{ width: '100%' }}>📺 Host a game</button></Link>
        {import.meta.env.DEV && <Link to="/dev"><button className="secondary" style={{ width: '100%' }}>🛠️ Dev tools</button></Link>}
      </div>
    </div>
  );
}
