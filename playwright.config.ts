import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests for the Liminal site (Astro + Svelte).
 *
 * The webServer block boots the real Astro dev server (`bun run dev`) and
 * Playwright waits for it to answer on http://localhost:4321 before the suite
 * runs. `reuseExistingServer` lets a developer keep their own `bun run dev`
 * running and have the tests attach to it instead of spawning a second one.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: "http://localhost:4321",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "bun run dev",
    url: "http://localhost:4321",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
