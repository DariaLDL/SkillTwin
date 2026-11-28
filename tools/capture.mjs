import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir("artifacts/screenshots", { recursive: true });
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
const desktop = await browser.newContext({
    viewport: { width: 1440, height: 1050 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  }),
  page = await desktop.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const base = process.env.TEST_URL || "http://localhost:3000";
for (const [name, path] of [
  ["01-home-desktop", "learn"],
  ["02-companion-3d", "companion"],
  ["03-wardrobe", "shop"],
  ["04-courses", "courses"],
  ["05-lesson", "lesson/1"],
  ["06-achievements", "achievements"],
  ["07-statistics", "progress"],
  ["08-profile", "profile"],
]) {
  await page.goto(`${base}/${path}`);
  await page.locator(".st-app").waitFor();
  if (path === "shop") await page.locator("[data-try=headphones]").click();
  if (await page.locator("[data-character]").count())
    await page.locator("[data-character][data-render]").waitFor();
  await page.screenshot({ path: `artifacts/screenshots/${name}.png` });
}
const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  }),
  phone = await mobile.newPage();
for (const [name, path] of [
  ["09-home-mobile", "learn"],
  ["10-wardrobe-mobile", "shop"],
  ["11-lesson-mobile", "lesson/1"],
]) {
  await phone.goto(`${base}/${path}`);
  await phone.locator(".st-app").waitFor();
  await phone.screenshot({ path: `artifacts/screenshots/${name}.png` });
}
await writeFile(
  "artifacts/capture-results.json",
  JSON.stringify(
    {
      errors,
      captures: 11,
      mode: "3D WebGL, reduced motion for still images",
      desktop: [1440, 1050],
      mobile: [390, 844],
    },
    null,
    2,
  ),
);
console.log({ captures: 11, errors });
await browser.close();
