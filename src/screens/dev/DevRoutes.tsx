// Dev-only routes. Never included in the production build (see App.tsx).
import { Route, Routes } from 'react-router-dom';
import { DevIndex } from './DevIndex';
import { DevRound } from './DevRound';
import { DevTeams } from './DevTeams';
import { DevSimulate } from './DevSimulate';
import { DevSolo } from './DevSolo';

export default function DevRoutes() {
  return (
    <Routes>
      <Route index element={<DevIndex />} />
      <Route path="round/:id" element={<DevRound />} />
      <Route path="teams" element={<DevTeams />} />
      <Route path="simulate" element={<DevSimulate />} />
      <Route path="solo" element={<DevSolo />} />
    </Routes>
  );
}
