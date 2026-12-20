import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.js',
  outputDir: '.local/test-results',
  reporter: 'list',
  workers: 1,
  timeout: 45000,
  expect: { timeout: 5000 },
  use: {
    channel: process.env.TEST_BROWSER || 'chrome',
    headless: true,
    baseURL: 'http://127.0.0.1:4184/',
    viewport: { width: 360, height: 800 },
    timezoneId: 'Asia/Shanghai',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4184 --strictPort',
    url: 'http://127.0.0.1:4184/',
    reuseExistingServer: false,
  },
})
