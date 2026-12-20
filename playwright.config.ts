import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas en navegador de la app compilada, servida por el Worker en local
 * (`npm run build` antes). Se ejecutan en GitHub con cada cambio.
 * En local se puede usar otro Chrome con PW_CHROMIUM=/ruta/al/chrome.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://localhost:8787',
    serviceWorkers: 'block',
    ...devices['Pixel 7'],
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  projects: [{ name: 'movil', use: { browserName: 'chromium' } }],
  webServer: {
    command: 'npx wrangler dev --port 8787 --local',
    url: 'http://localhost:8787',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { WRANGLER_SEND_METRICS: 'false' },
  },
});
