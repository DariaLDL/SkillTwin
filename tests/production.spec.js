import { test, expect } from "@playwright/test";
import { fakeSDK, sdkRequest } from "./support/auth-sdk.js";
const mockCloud = (page) =>
  page.route(sdkRequest, (r) =>
    r.fulfill({ contentType: "text/javascript", body: fakeSDK }),
  );
test("guest pages defer lesson data and auth; the real bundled SDK starts without external scripts", async ({
  page,
  request,
}) => {
  const info = await (await request.get("/version.json")).json();
  const seen = [],
    external = [],
    errors = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    seen.push(url.pathname);
    if (
      url.hostname.endsWith("supabase.co") ||
      url.hostname === "cdn.jsdelivr.net"
    )
      external.push(url.href);
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/https:\/\/[^/]+\.supabase\.co\//, (r) => r.abort());
  await page.goto("/learn");
  await expect(page.locator(".habitat-scene")).toBeVisible();
  expect(seen).not.toContain(info.assets.lessons);
  expect(seen).not.toContain(info.assets.supabase);
  await page.goto("/lesson/1");
  await expect(page.locator("#study-next")).toBeVisible();
  expect(seen).toContain(info.assets.lessons);
  await page.goto("/account");
  await expect(page.locator("#account-form")).toBeVisible();
  expect(seen).toContain(info.assets.supabase);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});
test("failed lesson downloads can retry without losing the previous progress", async ({
  page,
  request,
}) => {
  const info = await (await request.get("/version.json")).json();
  await page.clock.install();
  await page.addInitScript(() => {
    if (!localStorage.getItem("skilltwin:v2:local"))
      localStorage.setItem(
        "skilltwin:v2:local",
        JSON.stringify({
          name: "Existing progress",
          rewards: { "ai:2": { answers: [0] } },
        }),
      );
  });
  await page.route("**" + info.assets.lessons, (r) => r.abort());
  await page.goto("/lesson/1");
  await expect(
    page.getByRole("heading", { name: "Материалы не загрузились" }),
  ).toBeVisible();
  await page.clock.fastForward(60000);
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("skilltwin:v2:local")).studySeconds ||
        {},
    ),
  ).toEqual({});
  await page.unroute("**" + info.assets.lessons);
  await page
    .getByRole("link", { name: "Повторить загрузку", exact: true })
    .click();
  await expect(page.locator("#study-next")).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("skilltwin:v2:local")).rewards["ai:2"],
    ),
  ).toEqual({ answers: [0] });
});
async function seedAccount(
  page,
  { name = "Saved profile", conflict = false } = {},
) {
  await mockCloud(page);
  await page.addInitScript(
    ({ name, conflict }) => {
      const nativeSet = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (
          window.__denyCloudCache &&
          String(k).startsWith("skilltwin:cloud:record:")
        )
          throw new DOMException("Full", "QuotaExceededError");
        return nativeSet.call(this, k, v);
      };
      if (sessionStorage.getItem("test:seeded")) return;
      sessionStorage.setItem("test:seeded", "true");
      localStorage.setItem(
        "sb-ouiafhlpmuabwqpxyxvb-auth-token",
        JSON.stringify({ user: { id: "test-one", email: "one@example.test" } }),
      );
      localStorage.setItem(
        "test:remote:test-one",
        JSON.stringify({
          payload: {
            "skilltwin:v2:local": JSON.stringify({
              name: conflict ? "Remote profile" : name,
            }),
          },
          revision: conflict ? 2 : 1,
        }),
      );
      if (conflict)
        localStorage.setItem(
          "skilltwin:cloud:record:test-one",
          JSON.stringify({
            data: { "skilltwin:v2:local": JSON.stringify({ name }) },
            revision: 1,
            dirty: true,
          }),
        );
    },
    { name, conflict },
  );
}

test("authenticated storage failure preserves the previous value for writes and removals", async ({
  page,
}) => {
  await seedAccount(page);
  await page.goto("/profile");
  await expect(page.locator("[name=name]")).toHaveValue("Saved profile");
  await page.evaluate(() => {
    window.__denyCloudCache = true;
  });
  await page.locator("[name=name]").fill("Unsaved profile");
  await page.locator("#st-profile-form button").click();
  await expect(page.locator("#st-message")).toContainText(
    "Не удалось сохранить",
  );
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("skilltwin:v2:local")).name,
    ),
  ).toBe("Saved profile");
  expect(
    await page.evaluate(() => {
      const before = localStorage.getItem("skilltwin:v2:local");
      let threw = false;
      try {
        localStorage.removeItem("skilltwin:v2:local");
      } catch {
        threw = true;
      }
      return {
        threw,
        retained: before === localStorage.getItem("skilltwin:v2:local"),
      };
    }),
  ).toEqual({ threw: true, retained: true });
});
test("a failed conflict resolution retains the local copy until persistence succeeds", async ({
  page,
}) => {
  await seedAccount(page, { name: "Local profile", conflict: true });
  await page.goto("/account");
  await expect(page.locator("[data-action=remote]")).toBeVisible();
  await page.evaluate(() => {
    window.__denyCloudCache = true;
  });
  page.once("dialog", (d) => d.accept());
  await page.locator("[data-action=remote]").click();
  await expect(page.locator("#auth-message")).toContainText("Не удалось");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("skilltwin:v2:local")).name,
    ),
  ).toBe("Local profile");
  await page.evaluate(() => {
    window.__denyCloudCache = false;
  });
  page.once("dialog", (d) => d.accept());
  await page.locator("[data-action=remote]").click();
  await expect(page.locator("#cloud-status")).toContainText("облачная версия");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("skilltwin:v2:local")).name,
    ),
  ).toBe("Remote profile");
});
test("offline cloud writes survive reload and synchronize only after a successful retry", async ({
  page,
}) => {
  await seedAccount(page);
  await page.goto("/profile");
  await expect(page.locator("[name=name]")).toHaveValue("Saved profile");
  await page.evaluate(() => sessionStorage.setItem("test:rpc-offline", "true"));
  await page.locator("[name=name]").fill("Offline profile");
  await page.locator("#st-profile-form button").click();
  await page.goto("/account");
  await expect(page.locator("#cloud-status")).toContainText(
    "Не удалось синхронизировать",
  );
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("skilltwin:v2:local")).name,
    ),
  ).toBe("Offline profile");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("skilltwin:cloud:record:test-one"))
          .dirty,
    ),
  ).toBe(true);
  await page.evaluate(() => sessionStorage.removeItem("test:rpc-offline"));
  await page.locator("[data-action=sync]").click();
  await expect(page.locator("#cloud-status")).toContainText("синхронизирован");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("test:remote:test-one")).payload[
          "skilltwin:v2:local"
        ],
    ),
  ).toContain("Offline profile");
});
test("password recovery client flow validates and updates through the isolated SDK", async ({
  page,
}) => {
  await seedAccount(page);
  await page.goto("/account#type=recovery");
  await expect(
    page.getByRole("heading", { name: "Новый пароль" }),
  ).toBeVisible();
  await expect(page.locator("[name=email]")).toHaveCount(0);
  await page.locator("[name=password]").fill("short");
  await page.locator("#account-form button").click();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("test:updated-password-length"),
    ),
  ).toBeNull();
  await page.locator("[name=password]").fill("updated-test-password");
  await page.locator("#account-form button").click();
  await expect(page).toHaveURL(/\/learn$/);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("test:updated-password-length"),
    ),
  ).toBe("21");
});
test("public pages expose real lesson text without JavaScript and private pages stay noindex", async ({
  browser,
  request,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 640 },
  });
  const page = await context.newPage();
  await page.goto(
    (process.env.TEST_URL || "http://localhost:3000") +
      "/courses/python/lesson/1",
  );
  await expect(
    page.getByRole("heading", {
      name: "Переменные и типы",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator("article.st-content")).toContainText("Python");
  for (const route of [
    "/courses/javascript/lesson/21",
    "/courses/cpp/lesson/21",
    "/about",
  ]) {
    await page.goto((process.env.TEST_URL || "http://localhost:3000") + route);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      route,
    ).toBe(true);
  }
  await context.close();
  const account = await request.get("/account");
  expect(await account.text()).toContain("noindex, follow");
  expect(account.headers()["content-security-policy"]).toContain(
    "script-src-attr 'none'",
  );
  expect(account.headers()["content-security-policy"]).toContain(
    "script-src 'self';",
  );
  expect(account.headers()["content-security-policy"]).not.toContain(
    "cdn.jsdelivr.net",
  );
  const missing = await request.get("/courses/python/lesson/999");
  expect(missing.status()).toBe(404);
  for (const path of [
    "/.git/config",
    "/.env",
    "/tests/support/auth-sdk.js",
    "/tools/build.mjs",
    "/_headers",
    "/auth-config.js",
  ])
    expect((await request.get(path)).status(), path).toBe(404);
});
test("metadata follows course navigation and profile names remain inert text under CSP", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/courses/python");
  await expect(page).toHaveTitle(/Python за 21 день/);
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
    "href",
    /\/courses\/python$/,
  );
  await page.goto("/profile");
  const value = "<img src=x onerror=alert(1)>";
  await page.locator("[name=name]").fill(value);
  await page.locator("#st-profile-form button").click();
  await page.reload();
  await expect(page.locator("[name=name]")).toHaveValue(value);
  await expect(page.locator("img[src=x]")).toHaveCount(0);
  expect(
    await page.evaluate(() => window.skillTwinDiagnostics),
  ).toBeUndefined();
  expect(errors).toEqual([]);
});
test("hashed resources are cached and compressed while HTML can revalidate", async ({
  request,
}) => {
  const info = await (await request.get("/version.json")).json();
  const asset = await request.get(info.assets.app, {
    headers: { "accept-encoding": "gzip" },
  });
  expect(asset.headers()["cache-control"]).toContain("immutable");
  expect(asset.headers()["content-encoding"]).toBe("gzip");
  const conditional = await request.get(info.assets.app, {
    headers: { "if-none-match": asset.headers().etag },
  });
  expect(conditional.status()).toBe(304);
  const home = await request.get("/");
  expect(home.headers()["cache-control"]).not.toContain("immutable");
});
for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
])
  test(`desktop ${viewport.width}px keyboard navigation, profile and layout`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/learn");
    await expect(page.locator(".st-app")).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.locator(".st-skip")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
    await page.locator('.st-bottom a[href="/courses"]').focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#catalog-search")).toBeVisible();
    await page.locator("#catalog-search").fill("Python");
    await expect(page.locator(".st-course-card")).toHaveCount(1);
    await page.locator("[data-course=python]").focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".st-continue h3")).toContainText("Python");
    for (const path of ["/shop", "/profile", "/progress", "/achievements"]) {
      await page.goto(path);
      await expect(page.locator(".st-app")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        path,
      ).toBe(true);
    }
  });
