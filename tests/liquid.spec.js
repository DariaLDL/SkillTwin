import { test, expect } from "@playwright/test";

test("welcome keeps existing progress and skill map resumes the next real lesson", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "skilltwin:v1:progress",
      JSON.stringify({ completed: [1, 2], answers: {}, activityDates: [] }),
    );
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Маленький шаг. Большое будущее." }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Начать обучение", exact: true })
    .click();
  await expect(page.locator(".st-continue-progress small")).toHaveText(
    "2 / 14",
  );
  await page.locator('.lg-journey-link[href="/skills"]').click();
  await expect(page.locator(".lg-skill-node.done")).toHaveCount(2);
  await expect(page.locator(".lg-skill-node.current")).toHaveAttribute(
    "href",
    "/lesson/3",
  );
  await page.locator(".lg-skill-node.current").click();
  await expect(page.locator("#study-next")).toBeVisible();
  await expect(page.locator("h1")).toContainText("Как уточнить слабый ответ");
});

test("settings save a real goal and device motion preferences without losing progress", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.locator("#lg-settings-form [name=goal]").selectOption("15");
  await page.locator("#lg-settings-form [name=effects]").uncheck();
  await page.locator("#lg-settings-form [name=calm]").check();
  await page
    .getByRole("button", { name: "Сохранить настройки", exact: true })
    .click();
  await expect(page.getByRole("status")).toHaveText("Настройки сохранены");
  await page.reload();
  await expect(page.locator("#lg-settings-form [name=goal]")).toHaveValue("15");
  await expect(
    page.locator("#lg-settings-form [name=effects]"),
  ).not.toBeChecked();
  await expect(page.locator("#lg-settings-form [name=calm]")).toBeChecked();
  await page.locator('.st-bottom a[href="/learn"]').click();
  await expect(page.locator("[data-daily-minutes]")).toContainText("/ 15");
  await expect(page.locator("#twin-motion")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
