import { fakeSDK, sdkRequest } from "./auth-sdk.js";
import { test, expect } from "@playwright/test";
export function registerMobileFlows(label, prefix) {
  const routes = [
    "/learn",
    "/courses",
    "/shop",
    "/companion",
    "/profile",
    "/progress",
    "/achievements",
    "/lesson/1",
    "/quick",
    "/skills",
    "/settings",
  ];
  test(`${label} layout, navigation and readable forms`, async ({
    page,
  }, info) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const url of routes) {
      await page.goto(url);
      await expect(page.locator(".st-app")).toBeVisible();
      if (url.includes("/lesson/"))
        await expect(page.locator("#study-next")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        url,
      ).toBe(true);
      await expect(page.locator(".st-bottom")).toBeVisible();
      if (url === "/profile") {
        expect(
          await page
            .locator("[name=name]")
            .evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
        ).toBeGreaterThanOrEqual(16);
        await expect(
          page.getByRole("radio", { name: "Полярный медведь", exact: true }),
        ).toBeEnabled();
      }
      if (url === "/learn") {
        const box = await page.locator(".habitat-flight .st-button").boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        await page.screenshot({
          path: `artifacts/screenshots/${prefix}-${info.project.name}.png`,
        });
      }
    }
    expect(errors).toEqual([]);
  });
  test(`${label} real practice, daily reward, avatar and wardrobe`, async ({
    page,
  }) => {
    await page.goto("/quick");
    for (const answer of [1, 0, 2]) {
      await page.locator(`[data-option="${answer}"]`).tap();
      await page.locator("#st-check").tap();
      await page.locator("#st-next").tap();
    }
    await page.locator('.st-bottom a[href="/learn"]').tap();
    await page.locator("[data-claim-task=answers]").tap();
    await expect(page.locator("[data-task=answers]")).toHaveClass(/claimed/);
    await page.locator('.st-bottom a[href="/profile"]').tap();
    await page.locator("[name=name]").fill("Мой iPhone");
    await page
      .getByRole("radio", { name: "Полярный медведь", exact: true })
      .check();
    await page.locator("#st-profile-form button").tap();
    await page.reload();
    await expect(page.locator("[name=name]")).toHaveValue("Мой iPhone");
    await expect(
      page.getByRole("radio", { name: "Полярный медведь", exact: true }),
    ).toBeChecked();
    await page.locator('.st-bottom a[href="/shop"]').tap();
    await page.locator("#st-daily-gift").tap();
    await expect(page.locator("#st-daily-gift")).toBeDisabled();
    await page.locator("[data-try=headphones]").tap();
    await expect(page.locator("#fitting-note")).toContainText("Примеряем");
    await page.locator("#cancel-look").tap();
    await page.locator('.st-bottom a[href="/companion"]').tap();
    await page.locator("[data-pose=wave].st-motion-button").tap();
    await page.locator("[data-character]").tap();
    await expect(page.locator("#pet-bubble")).toContainText("здорово");
    const s = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("skilltwin:v2:local")),
    );
    expect(s.avatarId).toBe("polar");
    expect(s.shopSpent).toBeUndefined();
    expect(Object.values(s.dailyTasks)[0].claimed).toEqual(["answers"]);
  });
  test(`${label} signup and recovery client flows use an isolated API`, async ({
    page,
  }) => {
    await page.route(sdkRequest, (r) =>
      r.fulfill({ contentType: "text/javascript", body: fakeSDK }),
    );
    await page.goto("/account");
    await page.locator("[data-mode=signup]").tap();
    await page.locator("[name=email]").fill("iphone@example.test");
    await page.locator("[name=password]").fill("test-password");
    await page.locator(".st-consent input").check();
    await page.locator("#account-form button").tap();
    await expect(page.locator("#auth-message")).toContainText(
      "письмо с подтверждением",
    );
    await page.locator("[data-mode=login]").tap();
    await page.locator("[data-mode=reset]").tap();
    await page.locator("[name=email]").fill("iphone@example.test");
    await page.locator("#account-form button").tap();
    await expect(page.locator("#auth-message")).toContainText(
      "Если аккаунт существует",
    );
  });
}
