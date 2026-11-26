import { defineConfig, devices } from '@playwright/test'

// Load the local Supabase URL/keys (written by the backend in F0.1). Node 22 can read .env files natively.
try {
  process.loadEnvFile('.env.local')
} catch {
  // .env.local missing: helpers fail later with a clear message instead of crashing config loading.
}

const baseURL = process.env.BASE_URL ?? 'http://localhost:3000'

export default defineConfig({
  workers: 4,
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    // No traces for API tests: failure messages already carry the response body, and two workers running
    // API tests at once would otherwise fight over trace files in test-results/.
    // 60 s per test: the multi-user scenarios make dozens of requests to a dev server that compiles on demand.
    { name: 'api', testDir: './tests/api', timeout: 60_000, use: { trace: 'off' } },
    // Browsers are memory-hungry; one e2e worker at a time keeps the machine responsive (decisions.md).
    // The dev server compiles pages on demand, so browser tests get more time than the 30 s / 5 s defaults.
    {
      name: 'e2e',
      testDir: './tests/e2e',
      workers: 1,
      timeout: 60_000,
      expect: { timeout: 10_000 },
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // The dev server normally already runs in pane 5; reuse it rather than starting a second one.
  // Readiness is probed on /api/health so one broken page doesn't make Playwright think the server is down.
  webServer: {
    command: 'npm run dev',
    url: `${baseURL}/api/health`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
