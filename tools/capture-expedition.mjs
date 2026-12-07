import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const directory = "artifacts/screenshots/expedition";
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
const results = [],
  errors = [];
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
    page.on("pageerror", (e) => errors.push(e.message));
    for (const [name, path] of [
      ["home", "/learn"],
      ["companion", "/companion"],
      ["shop", "/shop"],
      ["courses", "/courses"],
      ["skills", "/skills"],
      ["lesson", "/courses/finance/lesson/1"],
      ["practice", "/quick"],
      ["achievements", "/achievements"],
      ["statistics", "/progress"],
      ["profile", "/profile"],
      ["settings", "/settings"],
      ["welcome", "/welcome"],
      ["login", "/account"],
      ["signup", "/account"],
    ]) {
      await page.goto((process.env.TEST_URL || "http://localhost:3000") + path);
      await page.locator(".st-app,.st-auth-page").waitFor();
      if (path === "/account") {
        await page.locator("#account-form").waitFor();
        if (name === "signup") await page.locator("[data-mode=signup]").click();
      }
      if (name === "lesson") await page.locator("#study-next").waitFor();
      if (await page.locator("[data-character]").count()) {
        await page
          .locator("[data-character][data-render=webgl]")
          .waitFor({ timeout: 15000 })
          .catch(() => {});
        await page
          .locator(".st-bear-loading-overlay")
          .waitFor({ state: "detached" });
      }
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() =>
        Promise.allSettled(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations !== Infinity)
            .map((a) => a.finished),
        ),
      );
      await page.evaluate(() => scrollTo(0, 0));
      const bounds = await page.evaluate(() => ({
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      const file = `${name}-${device}.png`;
      await page.screenshot({ path: `${directory}/${file}`, fullPage: true });
      results.push({
        name,
        path,
        device,
        file,
        render: (await page.locator("[data-character]").count())
          ? await page
              .locator("[data-character]")
              .first()
              .getAttribute("data-render")
          : null,
        ...bounds,
      });
    }
    await context.close();
  }
  await writeFile(
    "artifacts/expedition-captures.json",
    JSON.stringify(
      { recordedAt: new Date().toISOString(), errors, results },
      null,
      2,
    ) + "\n",
  );
  const overflow = results.filter((r) => r.scrollWidth > r.width);
  console.log({ captures: results.length, errors, overflow });
  if (errors.length || overflow.length) process.exitCode = 1;
} finally {
  await browser.close();
}
