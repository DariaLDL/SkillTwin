import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  outputDir: "test-results-iphone",
  testMatch: "iphone.mobile.js",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 10000 },
  reporter: [
    ["list"],
    ["json", { outputFile: "artifacts/iphone-results.json" }],
  ],
  use: {
    baseURL: process.env.TEST_URL || "http://localhost:3000",
    browserName: "webkit",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "iPhone-SE", use: { ...devices["iPhone SE"] } },
    { name: "iPhone-13", use: { ...devices["iPhone 13"] } },
    { name: "iPhone-15-Pro-Max", use: { ...devices["iPhone 15 Pro Max"] } },
    { name: "iPhone-landscape", use: { ...devices["iPhone 13 landscape"] } },
  ],
});
