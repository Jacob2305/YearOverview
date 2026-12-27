import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Home } from './screens/Home';
import { HostScreen } from './screens/host/HostScreen';
import { PlayerScreen } from './screens/player/PlayerScreen';
import { SoloTest } from './screens/SoloTest'; // TEMPORARY (remove before game day)
import { ConfigWarning } from './screens/ConfigWarning';

// Dev tools. In a production build import.meta.env.DEV is false,
// so this import is removed and none of the dev code ships.
const DevRoutes = import.meta.env.DEV ? lazy(() => import('./screens/dev/DevRoutes')) : null;

export function App() {
  return (
    <>
      {import.meta.env.DEV && <ConfigWarning />}
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/host" element={<HostScreen />} />
          <Route path="/play" element={<PlayerScreen />} />
          <Route path="/solo" element={<SoloTest />} /> {/* TEMPORARY solo test (remove before game day) */}
          {DevRoutes && <Route path="/dev/*" element={<DevRoutes />} />}
          <Route path="*" element={<Home />} />
        </Routes>
      </Suspense>
    </>
  );
}
