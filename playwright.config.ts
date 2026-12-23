import { defineConfig, devices } from '@playwright/test';

// Tests run against the production build, so the /brick-racer/ base path is covered.
const URL = 'http://127.0.0.1:4179/brick-racer/';
export const QA_URL = 'http://127.0.0.1:4180/brick-racer/';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  // Some tests take over half of the default 30 s here, and CI is slower.
  timeout: 60_000,
  retries: 0,
  use: { baseURL: URL, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
    { name: 'phone', use: { ...devices['Pixel 7 landscape'] } },
  ],
  webServer: [
    {
      command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4179 --strictPort',
      url: URL,
      reuseExistingServer: false,
    },
    // The QA build reads the owned parts from `?own=`, to reach parts the shop will sell.
    {
      command:
        'npx vite build --mode qa --outDir dist-qa && ' +
        'npx vite preview --outDir dist-qa --host 127.0.0.1 --port 4180 --strictPort --bypass-lock',
      url: QA_URL,
      reuseExistingServer: false,
    },
  ],
});
