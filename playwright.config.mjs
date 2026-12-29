import os from 'node:os';
import { defineConfig, devices } from '@playwright/test';
import { waitForTurn } from './tests/e2e-queue.mjs';

// This file is loaded by the runner and again by every worker (TEST_WORKER_INDEX): only the runner of real tests waits its turn.
const LIST = process.argv.includes('--list');
if (!LIST && process.env.TEST_WORKER_INDEX === undefined) await waitForTurn();

// PW_PORT / PW_OUT let parallel runs (several agents at once) use their own server and output dir.
const PORT = Number(process.env.PW_PORT) || 8795;
const CI = !!process.env.CI;
// Chromium projects use the system Chrome; PW_CHANNEL='' = Playwright's bundled Chromium (e.g. in the Playwright docker image).
const CHANNEL = process.env.PW_CHANNEL ?? 'chrome';
// WebKit (ipad/iphone/safari) needs libraries this host lacks: those projects run only with PW_WEBKIT=1, via `pnpm test:webkit` (docker).
const WEBKIT = !!process.env.PW_WEBKIT;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: process.env.PW_OUT || 'test-results',
  fullyParallel: true,
  workers: Math.max(1, Math.min(6, Math.floor(os.availableParallelism() / 2))),
  retries: CI ? 1 : 0,
  timeout: 45_000,
  expect: {
    timeout: 7_000,
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.01 },
  },
  // `--list` must not replace the report of the last run.
  reporter: LIST
    ? [['list']]
    : [['list'], ['html', { open: 'never', outputFolder: process.env.PW_OUT ? `${process.env.PW_OUT}-report` : 'playwright-report' }]],
  webServer: {
    command: `node tests/serve.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !CI,
    timeout: 15_000,
  },
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: CHANNEL, // system Chrome, no browser download
    reducedMotion: 'reduce',
    actionTimeout: 7_000,
    navigationTimeout: 15_000,
    // Recording every test costs about a third of the CPU: PW_TRACE=1 when a failure has to be looked into.
    trace: process.env.PW_TRACE ? 'retain-on-failure' : 'off',
  },
  projects: [
    {
      name: 'laptop',
      use: { viewport: { width: 1280, height: 800 } },
      // Screenshots are taken on the phone only.
      testIgnore: /screenshots\.spec/,
    },
    {
      name: 'phone',
      use: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 },
      // Keyboard-only flows and the laptop no-scroll guard need a laptop.
      testIgnore: /keyboard\.spec|no-scroll\.spec/,
      // `{ tag: '@laptop' }` = logic that does not depend on the screen or the finger: once is enough.
      grepInvert: /@laptop/,
    },
    // Cross-browser checks of the «what's new» dialog only (iPad/iPhone Safari, Android Chrome, desktop Safari).
    // It draws in software, in docker: a click may have to wait long.
    // WebKit = Playwright's own build (`pnpm exec playwright install webkit`); channel '' = no system Chrome (undefined would not override the top-level 'chrome').
    { name: 'ipad', testMatch: /news\.spec/, use: { ...devices['iPad (gen 7)'], channel: '', actionTimeout: 20_000 } },
    { name: 'iphone', testMatch: /news\.spec/, use: { ...devices['iPhone 13'], channel: '', actionTimeout: 20_000 } },
    {
      name: 'android',
      testMatch: /news\.spec/,
      use: { ...(({ defaultBrowserType, ...d }) => d)(devices['Pixel 7']), channel: CHANNEL },
    },
    {
      name: 'safari',
      testMatch: /news\.spec/,
      use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 }, channel: '', actionTimeout: 20_000 },
    },
  ].filter((p) => WEBKIT === ['ipad', 'iphone', 'safari'].includes(p.name)),
});
