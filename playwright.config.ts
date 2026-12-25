import { defineConfig, devices } from "@playwright/test";

// Uses the container's preinstalled Chromium (pinned @playwright/test may differ
// from the browser build, so point at the known executable).
const CHROMIUM = "/opt/pw-browsers/chromium";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    locale: "he-IL",
    launchOptions: { executablePath: CHROMIUM, args: ["--no-sandbox"] },
    trace: "off",
  },
  projects: [
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 5"], launchOptions: { executablePath: CHROMIUM, args: ["--no-sandbox"] } },
    },
  ],
  // Reuse a server you already started (npm run build && npm start). Set
  // E2E_NO_SERVER=1 to skip auto-start.
  webServer: process.env.E2E_NO_SERVER
    ? undefined
    : {
        command: "npm start",
        url: "http://localhost:3000/login",
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
