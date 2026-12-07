import { test, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
test("all sitemap pages remain readable without JavaScript at 320px", async ({
  browser,
  request,
}) => {
  const started = Date.now(),
    xml = await (await request.get("/sitemap.xml")).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (m) => new URL(m[1]).pathname,
  );
  expect(paths).toHaveLength(177);
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 640 },
  });
  const page = await context.newPage(),
    issues = [];
  for (const path of paths) {
    const response = await page.goto(
      (process.env.TEST_URL || "http://localhost:3000") + path,
    );
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const headings = await page.getByRole("heading", { level: 1 }).count();
    if (response.status() !== 200 || width > 321 || headings !== 1)
      issues.push({ path, status: response.status(), width, headings });
  }
  await context.close();
  await writeFile(
    "artifacts/public-pages-results.json",
    JSON.stringify(
      {
        recordedAt: new Date().toISOString(),
        pages: paths.length,
        javaScript: false,
        viewport: [320, 640],
        durationMs: Date.now() - started,
        issues,
      },
      null,
      2,
    ) + "\n",
  );
  expect(issues).toEqual([]);
});
