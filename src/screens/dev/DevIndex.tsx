import { Link } from 'react-router-dom';
import { gameConfig } from '../../config/game.config';
import { roundRegistry } from '../../rounds/registry';
import { checkConfig } from '../../core/plan';

export function DevIndex() {
  const problems = checkConfig();
  return (
    <div className="page" style={{ maxWidth: 720, paddingTop: problems.length ? 120 : 16 }}>
      <h1>🛠️ Dev tools</h1>
      <div className="row" style={{ marginBottom: 16 }}>
        <Link to="/dev/solo"><button>🎮 Solo test (play it all yourself)</button></Link>
        <Link to="/dev/teams"><button className="secondary">👥 Teams playground</button></Link>
        <Link to="/dev/simulate"><button className="secondary">🧪 Simulate a room</button></Link>
      </div>

      <h2>Rounds</h2>
      <p className="muted">In game order. Tap one to play it alone (no Firebase, no teams).</p>
      <div style={{ display: 'grid', gap: 10 }}>
        {gameConfig.rounds.map((slot, i) => {
          const def = roundRegistry[slot.id];
          const label = `${String(i + 1).padStart(2, '0')}. ${def?.title ?? slot.id}`;
          const tags = [
            slot.side ? '↪ side stop' : '🛣️ main road',
            slot.enabled ? '✅ on' : '⛔ off',
            def ? '' : '🚧 not built yet',
          ].filter(Boolean).join(' · ');
          return def ? (
            <Link key={slot.id} to={`/dev/round/${slot.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
              <div className="card"><strong>{label}</strong><div className="muted">{tags}</div></div>
            </Link>
          ) : (
            <div key={slot.id} className="card" style={{ opacity: 0.5 }}>
              <strong>{label}</strong><div className="muted">{tags}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
