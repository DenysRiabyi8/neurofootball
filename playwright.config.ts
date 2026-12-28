import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  reporter: 'line',
  // The installed Google Chrome is enough, so no extra browser has to be downloaded
  // A step that waits for a screen that is already gone fails quickly
  use: { actionTimeout: 8000, channel: 'chrome', baseURL: 'http://localhost:4173', viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'uk-UA', colorScheme: 'light', reducedMotion: 'reduce' },
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 120_000 },
});
