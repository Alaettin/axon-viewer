import { defineConfig } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Eigene Datenablage je Lauf; Worker erben die Variable, globalTeardown räumt sie weg
process.env.E2E_DATA_DIR ??= mkdtempSync(join(tmpdir(), 'axon-viewer-e2e-'));
const PORT = 3241;

/**
 * Läuft gegen den gebauten Dienst (vorher `pnpm build`) und die echte Instanz rc.test.dti.neoception.dev.
 * Axon Core braucht je Aufruf 3 bis 25 s, daher die langen Zeitgrenzen.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 240_000,
  expect: { timeout: 90_000 },
  reporter: 'list',
  globalTeardown: './e2e/teardown.ts',
  use: { baseURL: `http://localhost:${PORT}`, locale: 'de-DE', viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'node server/dist/index.js',
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    env: { PORT: String(PORT), DATA_DIR: process.env.E2E_DATA_DIR, ADMIN_USER: 'admin', ADMIN_PASSWORD: 'password', JWT_SECRET: 'e2e-geheimnis-nur-fuer-den-testlauf-0123456789' },
  },
});
