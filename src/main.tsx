import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { applyTheme } from './config/theme';
import { checkConfig } from './core/plan';
import './styles.css';

applyTheme();

if (import.meta.env.DEV) {
  for (const p of checkConfig()) console.error(`⚠️ CONFIG: ${p}`);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
