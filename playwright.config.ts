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
    { name: 'api', testDir: './tests/api' },
    { name: 'e2e', testDir: './tests/e2e', use: { ...devices['Desktop Chrome'] } },
  ],
  // The dev server normally already runs in pane 5; reuse it rather than starting a second one.
  webServer: {
    command: 'npm run dev',
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
