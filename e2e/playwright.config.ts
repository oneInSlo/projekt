import { defineConfig, devices } from "@playwright/test"

const isCI = Boolean(process.env.CI)
const frontendUrl = process.env.E2E_FRONTEND_URL ?? "http://localhost:5173"
const backendUrl = process.env.E2E_BACKEND_URL ?? "http://localhost:3000"

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: 0,
  reporter: isCI
    ? [["list"], ["github"], ["html", { open: "never" }], ["json", { outputFile: "results.json" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: frontendUrl,
    video: "retain-on-failure",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: isCI ? "chromium" : "msedge",
      use: { ...devices["Desktop Chrome"], channel: isCI ? undefined : "msedge" },
    },
  ],
  webServer: [
    {
      command: "npm start",
      cwd: "../backend",
      url: `${backendUrl}/health`,
      reuseExistingServer: !isCI,
      timeout: 60_000,
    },
    {
      command: "npm run preview -- --port 5173 --strictPort",
      cwd: "../frontend",
      url: frontendUrl,
      reuseExistingServer: !isCI,
      timeout: 60_000,
    },
  ],
})
