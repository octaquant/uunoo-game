import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: 1,
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 1920, height: 1080 },
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'Desktop-1080p-Landscape',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
    },
    {
      name: 'Mobile-Landscape-19.5x9',
      use: { ...devices['Pixel 7'], viewport: { width: 915, height: 412 } },
    },
    {
      name: 'Mobile-Portrait-Guard',
      use: { ...devices['Pixel 7'], viewport: { width: 412, height: 915 } },
    },
  ],
});
