import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against a deployed app, not a local build.
// BASE_URL chooses the environment. It defaults to the staging web app.
const baseUrl = process.env.BASE_URL || 'https://bp-calc-stg.azurewebsites.net';

export default defineConfig({
  testDir: './tests',
  // Retry twice: in case of a slow start.
  retries: 2,
  reportSlowTests: null,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['junit', { outputFile: 'test-results/results.xml' }]
  ],
  use: {
    baseURL: baseUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // A Free tier app can take about a minute.
    navigationTimeout: 90_000
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ]
});
