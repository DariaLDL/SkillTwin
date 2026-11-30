import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const base = process.env.TEST_URL || "http://localhost:3000",
  results = [];
for (const rate of [1, 4]) {
  const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    }),
    page = await context.newPage(),
    cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 80,
    downloadThroughput: 1600000 / 8,
    uploadThroughput: 750000 / 8,
  });
  await page.addInitScript(() => {
    window.__longTasks = [];
    new PerformanceObserver((list) =>
      window.__longTasks.push(
        ...list.getEntries().map((e) => Math.round(e.duration)),
      ),
    ).observe({ type: "longtask", buffered: true });
  });
  await page.goto(base + "/learn");
  await page.locator(".st-app").waitFor();
  const appVisibleMs = await page.evaluate(() => Math.round(performance.now()));
  await page.locator('.st-bottom a[href="/companion"]').tap();
  await page.locator("[data-character]").waitFor();
  await page.waitForTimeout(5500);
  let before = await page.evaluate(() => window.skillTwinDiagnostics());
  let started = Date.now();
  await page.waitForTimeout(3000);
  let after = await page.evaluate(() => window.skillTwinDiagnostics()),
    elapsed = Date.now() - started;
  if (before.mode !== after.mode) {
    before = after;
    started = Date.now();
    await page.waitForTimeout(3000);
    after = await page.evaluate(() => window.skillTwinDiagnostics());
    elapsed = Date.now() - started;
  }
  results.push({
    cpuSlowdown: rate,
    network: "1.6 Mbps down / 80 ms latency; local uncompressed HTTP preview",
    viewport: [390, 844],
    coldAppVisibleMs: appVisibleMs,
    mode: after.mode,
    renderedFrames:
      after.mode === before.mode
        ? after.model?.renderFrames - before.model?.renderFrames
        : null,
    observedAnimationFPS:
      after.model && after.mode === before.mode
        ? Math.round(
            ((after.model.renderFrames - before.model.renderFrames) / elapsed) *
              1000 *
              10,
          ) / 10
        : null,
    averageRenderMilliseconds: after.model?.averageRenderMilliseconds,
    pixelRatio: after.model?.pixelRatio,
    geometries: after.geometries,
    textures: after.textures,
    longTasks: await page.evaluate(() => window.__longTasks),
  });
  await context.close();
}
const report = {
  environment:
    "Headless Chromium on Linux with software WebGL (SwiftShader). Measurements are emulator diagnostics, not physical iPhone benchmarks.",
  recordedAt: new Date().toISOString(),
  results,
};
await writeFile(
  "artifacts/performance-results.json",
  JSON.stringify(report, null, 2),
);
console.log(report);
await browser.close();
