import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const directory = "artifacts/screenshots";
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  headless: true,
  args: [
    "--no-sandbox",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const errors = [],
  results = [];
try {
  for (const [device, viewport] of [
    ["desktop", { width: 1440, height: 1050 }],
    ["mobile", { width: 390, height: 844 }],
  ]) {
    const context = await browser.newContext({
      viewport,
      reducedMotion: "reduce",
      isMobile: device === "mobile",
      hasTouch: device === "mobile",
    });
    await context.route("https://*.supabase.co/**", (route) => route.abort());
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    for (const route of ["welcome", "skills", "settings", "account"]) {
      await page.goto(
        (process.env.TEST_URL || "http://localhost:3000") + "/" + route,
      );
      if (route === "account")
        await page
          .getByRole("heading", { name: "С возвращением!", exact: true })
          .waitFor();
      else await page.locator(".st-app").waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() =>
        Promise.allSettled(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations !== Infinity)
            .map((a) => a.finished),
        ),
      );
      const bounds = await page.evaluate(() => ({
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      const file = `liquid-${route}-${device}.png`;
      await page.screenshot({ path: directory + "/" + file });
      results.push({ route, device, file, ...bounds });
    }
    await context.close();
  }
  await writeFile(
    "artifacts/liquid-captures.json",
    JSON.stringify({ errors, results }, null, 2) + "\n",
  );
  console.log({
    captures: results.length,
    errors,
    overflow: results.filter((x) => x.scrollWidth > x.width),
  });
  if (errors.length || results.some((x) => x.scrollWidth > x.width))
    process.exitCode = 1;
} finally {
  await browser.close();
}
