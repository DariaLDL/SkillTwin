import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "android.mobile.js",
  outputDir: "test-results-android",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 10000 },
  reporter: [
    ["list"],
    ["json", { outputFile: "artifacts/android-results.json" }],
  ],
  use: {
    baseURL: process.env.TEST_URL || "http://localhost:3000",
    browserName: "chromium",
    headless: true,
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
      args: [
        "--no-sandbox",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
      ],
    },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "Pixel-7", use: { ...devices["Pixel 7"] } },
    { name: "Galaxy-S9", use: { ...devices["Galaxy S9+"] } },
    { name: "Pixel-5-landscape", use: { ...devices["Pixel 5 landscape"] } },
  ],
});
