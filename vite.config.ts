import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const integration = process.env.INTEGRATION === '1';

export default defineConfig({
  plugins: [react()],
  test: {
    // `npm test` runs the fast pure-logic tests.
    // `npm run test:rules` runs *.integration.test.ts against the emulator.
    include: integration ? ['src/**/*.integration.test.ts'] : ['src/**/*.test.ts'],
    exclude: integration ? [] : ['src/**/*.integration.test.ts', 'node_modules/**'],
    testTimeout: 20_000,
  },
} as never);
