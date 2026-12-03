import { test, expect } from "@playwright/test";
const state = (p) =>
  p.evaluate(() =>
    JSON.parse(localStorage.getItem("skilltwin:v2:local") || "{}"),
  );
async function open(p, url) {
  await p.goto(url);
  await expect(p.locator(".st-app")).toBeVisible();
}
test("daily tasks track real answers, claim once and preserve history after refresh", async ({
  page,
}) => {
  await open(page, "/quick");
  for (const answer of [1, 0, 2]) {
    await page.locator(`[data-option="${answer}"]`).click();
    await page.locator("#st-check").click();
    await page.locator("#st-next").click();
  }
  await page.locator('.st-bottom a[href="/learn"]').click();
  await expect(page.locator("[data-task=answers]")).toHaveClass(/ready/);
  await expect(page.locator("[data-task=lesson]")).not.toHaveClass(/ready/);
  await page.locator("[data-claim-task=answers]").evaluate((b) => {
    b.click();
    b.click();
  });
  await expect(page.locator("[data-task=answers]")).toHaveClass(/claimed/);
  await expect(page.locator(".st-wallet-coin b")).toHaveText("5");
  const s = await state(page),
    entry = Object.values(s.dailyTasks)[0];
  expect(entry.answers.length).toBe(3);
  expect(entry.claimed).toEqual(["answers"]);
  await page.reload();
  await expect(page.locator("[data-task=answers]")).toHaveClass(/claimed/);
  await page.locator('.lg-utilities a[href="/progress"]').click();
  await expect(page.locator(".st-v4-stats")).toContainText(
    "Ежедневных заданий выполнено",
  );
  await expect(
    page.locator(".st-v4-stats .st-card").nth(4).locator("strong"),
  ).toHaveText("1");
});
test("selectable avatars are previewed, saved and restored in the header", async ({
  page,
}) => {
  await open(page, "/profile");
  await page.locator("[name=name]").fill("Дарья");
  await page
    .getByRole("radio", { name: "Полярный медведь", exact: true })
    .check();
  expect((await state(page)).avatarId).toBeUndefined();
  await page.locator("#st-profile-form button[type=submit]").click();
  await expect(page.locator(".st-avatar svg")).toBeVisible();
  expect((await state(page)).avatarId).toBe("polar");
  await page.reload();
  await expect(
    page.getByRole("radio", { name: "Полярный медведь", exact: true }),
  ).toBeChecked();
  await page.getByRole("radio", { name: "Зелёный рост", exact: true }).check();
  await page.locator("#st-profile-form button[type=submit]").click();
  await page.locator('.st-bottom a[href="/learn"]').click();
  expect((await state(page)).avatarId).toBe("leaf");
  await expect(page.locator(".st-avatar path")).toHaveCount(2);
});
test("pausing the bear survives a route change and a clothing preview", async ({
  page,
}) => {
  await open(page, "/companion");
  await page.locator("#twin-motion").click();
  await page.locator('.st-bottom a[href="/shop"]').click();
  await expect(page.locator("#twin-motion")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator("[data-try=hoodie]").click();
  await expect(page.locator("#twin-motion")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(
    (
      await page.evaluate(async () =>
        (await import("/character-loader.js")).characterDiagnostics(),
      )
    ).model.paused,
  ).toBe(true);
  const before = (
    await page.evaluate(async () =>
      (await import("/character-loader.js")).characterDiagnostics(),
    )
  ).model.time;
  await page.waitForTimeout(200);
  expect(
    (
      await page.evaluate(async () =>
        (await import("/character-loader.js")).characterDiagnostics(),
      )
    ).model.time,
  ).toBe(before);
  await page.locator("#twin-motion").click();
  await expect(page.locator("#twin-motion")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});
test("WebGL context loss switches to a working animated bear", async ({
  page,
}) => {
  // Keep the initial GL frame stable on software GPUs; test context loss itself.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/companion");
  await expect(page.locator("[data-character]")).toHaveAttribute(
    "data-render",
    "webgl",
  );
  await page
    .locator("canvas")
    .evaluate((c) =>
      c.dispatchEvent(new Event("webglcontextlost", { cancelable: true })),
    );
  await expect(page.locator("[data-character]")).toHaveAttribute(
    "data-render",
    "vector",
  );
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.locator("[data-pose=dance].st-motion-button").click();
  await expect(
    page.locator("[data-pose=dance].st-motion-button"),
  ).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-character]").press("Enter");
  await expect(page.locator("#pet-bubble")).toContainText("здорово");
  expect(
    (
      await page.evaluate(async () =>
        (await import("/character-loader.js")).characterDiagnostics(),
      )
    ).mode,
  ).toBe("vector");
});
test("fallback preview resets a purchased or unpurchased fur colour back to white", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...a) {
      return t.startsWith("webgl") ? null : get.call(this, t, ...a);
    };
  });
  await open(page, "/shop");
  await page.locator("[data-shop-category=color]").click();
  await page.locator("[data-try=lavender]").click();
  await expect(
    page
      .locator(".st-vector-bear radialGradient")
      .first()
      .locator("stop")
      .nth(1),
  ).toHaveAttribute("stop-color", "#8b70e8");
  await page.locator("#cancel-look").click();
  await expect(
    page
      .locator(".st-vector-bear radialGradient")
      .first()
      .locator("stop")
      .nth(1),
  ).toHaveAttribute("stop-color", "#f9f5ef");
  expect((await state(page)).shopSpent).toBeUndefined();
});
test("failed storage cannot mark daily tasks as claimed", async ({ page }) => {
  await page.addInitScript(() => {
    const date = new Date().toLocaleDateString("en-CA");
    localStorage.setItem(
      "skilltwin:v2:local",
      JSON.stringify({
        dailyTasks: {
          [date]: {
            goalSeconds: 600,
            answers: ["ai:1:0", "ai:1:1", "ai:1:2"],
            lessons: [],
            claimed: [],
          },
        },
      }),
    );
  });
  await open(page, "/learn");
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "skilltwin:v2:local")
        throw new DOMException("Quota", "QuotaExceededError");
      return set.call(this, k, v);
    };
  });
  await page.locator("[data-claim-task=answers]").click();
  await expect(page.locator("[data-claim-task=answers]")).toBeEnabled();
  expect(Object.values((await state(page)).dailyTasks)[0].claimed).toEqual([]);
  await expect(page.locator(".st-wallet-coin b")).toHaveText("0");
});

test("the app and character controls work while the 3D module is still loading", async ({
  page,
}) => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route(
    /\/assets\/character(?:-|\.bundle)[^/]*\.js(?:\?.*)?$/,
    async (r) => {
      await gate;
      const response = await r.fetch();
      const headers = response.headers();
      delete headers["content-encoding"];
      delete headers["content-length"];
      await r.fulfill({
        status: response.status(),
        headers,
        body:
          (await response.text()) + "\nwindow.__skillTwinModelLoaded = true;",
      });
    },
  );
  await page.goto("/companion");
  await expect(page.locator(".st-app")).toBeVisible();
  await expect(page.locator("[data-character]")).toHaveAttribute(
    "data-render",
    "vector",
  );
  await page.locator("[data-pose=dance].st-motion-button").click();
  await expect(
    page.locator("[data-pose=dance].st-motion-button"),
  ).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-character]").click();
  await expect(page.locator("#pet-bubble")).toContainText("здорово");
  await page.evaluate(() => {
    window.__entrance = document
      .querySelector("main")
      .animate([{ opacity: 0.8 }, { opacity: 1 }], {
        duration: 60000,
        fill: "both",
      });
  });
  release();
  await page.waitForFunction(() => window.__skillTwinModelLoaded);
  await expect(page.locator("[data-character] canvas")).toHaveCount(0);
  await expect(page.locator("[data-character]")).toHaveAttribute(
    "data-render",
    "vector",
  );
  await page.evaluate(() => window.__entrance.finish());
  await expect(page.locator("[data-character]")).toHaveAttribute(
    "data-render",
    "webgl",
  );
  expect(
    (
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem("skilltwin:v2:local")),
      )
    ).twinPose,
  ).toBe("dance");
});

test("one late-evening lesson cannot invent an extra day in the local learning series", async ({
  browser,
}) => {
  const context = await browser.newContext({
      timezoneId: "Europe/Moscow",
      viewport: { width: 1440, height: 1000 },
    }),
    page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem(
      "skilltwin:v2:local",
      JSON.stringify({ days: ["2026-11-30"] }),
    );
    localStorage.setItem(
      "skilltwin:v1:courses",
      JSON.stringify({
        enrollments: {
          python: {
            lessons: { 1: { completedAt: "2026-11-29T23:30:00.000Z" } },
          },
        },
      }),
    );
  });
  await open(page, "/progress");
  await expect(
    page.locator(".st-v4-stats .st-card").nth(3).locator("strong"),
  ).toHaveText("1");
  await context.close();
});
