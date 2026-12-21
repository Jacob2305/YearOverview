import { useState } from 'react';
import { checkConfig } from '../core/plan';

/** Dev only: a loud banner if game.config.ts has problems. */
export function ConfigWarning() {
  const [hidden, setHidden] = useState(false);
  const problems = checkConfig();
  if (hidden || problems.length === 0) return null;
  return (
    <div
      role="alert"
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 9999,
        background: '#d64545', color: '#fff', padding: '8px 12px', fontSize: 16,
        display: 'flex', gap: 12, alignItems: 'flex-start',
      }}
    >
      <div style={{ flex: 1 }}>
        <strong>⚠️ Config problem (dev only)</strong>
        <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
          {problems.map((p) => <li key={p}>{p}</li>)}
        </ul>
      </div>
      <button className="secondary" onClick={() => setHidden(true)}>Hide</button>
    </div>
  );
}
