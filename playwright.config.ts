import { defineConfig, devices } from '@playwright/test';

// Tests run against the production build, so the /brick-racer/ base path is covered.
const URL = 'http://127.0.0.1:4179/brick-racer/';
export const QA_URL = 'http://127.0.0.1:4180/brick-racer/';

// Beside other tests its clock would measure the machine's load (docs/decisions/0013).
const FRAME_TIME = 'frame-time.spec.ts';
// The same on every screen, or at a size of their own: once is enough (same document).
const ONCE = [
  'canyon.spec.ts',
  'cliffs-moon.spec.ts',
  'effects.spec.ts',
  'race-look.spec.ts',
  'results.spec.ts',
  'rides.spec.ts',
  'saving.spec.ts',
  'shop-info.spec.ts',
  'zoom.spec.ts',
];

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
      testIgnore: FRAME_TIME,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
    {
      name: 'phone',
      testIgnore: [FRAME_TIME, ...ONCE],
      // Only outcomes of the sim, the same on every screen; the toggle is still tried with a finger.
      grepInvert: /computer cars (race|off): /,
      use: { ...devices['Pixel 7 landscape'] },
    },
    {
      name: 'frame-time',
      testMatch: FRAME_TIME,
      dependencies: ['desktop', 'phone'],
      use: { ...devices['Pixel 7 landscape'] },
    },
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
