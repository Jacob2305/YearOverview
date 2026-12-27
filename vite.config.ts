import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Works on Windows and Mac: test:rules runs `vitest run --mode integration`.
const integration = process.argv.includes('integration') || process.env.INTEGRATION === '1';
// `npm run dev:https` (= vite --mode https): a self-signed HTTPS dev server, so
// iPhones allow motion on the Toronto tilt test page. Normal `npm run dev` is unchanged.
const https = process.argv.includes('https');

export default defineConfig(async () => ({
  // The HTTPS plugin is only loaded for dev:https.
  plugins: [react(), ...(https ? [(await import('@vitejs/plugin-basic-ssl')).default()] : [])],
  test: {
    // `npm test` runs the fast pure-logic tests.
    // `npm run test:rules` runs *.integration.test.ts against the emulator.
    include: integration ? ['src/**/*.integration.test.ts'] : ['src/**/*.test.ts'],
    exclude: integration ? [] : ['src/**/*.integration.test.ts', 'node_modules/**'],
    testTimeout: 20_000,
  },
}) as never);
