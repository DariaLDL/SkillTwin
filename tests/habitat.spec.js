import { test, expect } from "@playwright/test";
import { courses } from "../courses.js";
import { full } from "../lesson-content.js";
import { mkdir } from "node:fs/promises";
async function theory(page, c, l) {
  for (let i = 0; i < 100; i++) {
    if (
      (await page.locator("#lesson-start").isVisible()) &&
      (await page.locator("#lesson-start").isEnabled())
    ) {
      await page.locator("#lesson-start").click();
      return;
    }
    if (await page.locator("[data-mini-verify]").first().isVisible()) {
      const question = await page.locator(".st-mini-game h2").innerText(),
        q = l.quiz.find((q) => q.question === question),
        proposal = await page.locator(".st-game-proposal").innerText();
      await page
        .locator(`[data-mini-verify="${proposal === q.options[q.correct]}"]`)
        .click();
    }
    if (await page.locator("[data-mini-order]").count()) {
      const buttons = await page.locator("[data-mini-order]").count();
      for (let n = 0; n < buttons; n++)
        await page.locator(`[data-mini-order="${n}"]`).click();
    }
    if (await page.locator("#mini-reveal").isVisible())
      await page.locator("#mini-reveal").click();
    if (await page.locator("#lesson-start").isVisible()) {
      await page.locator("#lesson-start").click();
      return;
    }
    await page.locator("#study-next").click();
  }
  throw Error("Lesson theory did not finish");
}
async function quiz(page, l) {
  for (const q of l.quiz) {
    await page.locator(`[data-option="${q.correct}"]`).click();
    await page.locator("#lesson-check").click();
    await expect(page.locator(".st-feedback")).toContainText(q.explanation);
    await page.locator("#lesson-next").click();
  }
  await page.locator("#lesson-retry").click();
}
async function practice(page, c, l) {
  const d = c.legacy
    ? full.ai.find((x) => String(x.day) === l.id)
    : full.courses
        .find((x) => x.id === c.id)
        .modules.flatMap((x) => x.lessons)
        .find((x) => x.id === l.id);
  await page.locator("#lesson-draft").fill("");
  await page.locator("#lesson-finish").click();
  await expect(page.locator("#lesson-msg")).toContainText("Заполни ответ");
  const answer =
    "Учебная работа: я описываю цель, выбираю подходящий инструмент, проверяю результат по условиям задачи и объясняю каждый шаг. ".repeat(
      5,
    );
  await page.locator("#lesson-draft").fill(answer);
  for (const box of await page.locator("[data-criterion]").all())
    await box.check();
  await page.locator("#lesson-finish").click();
  await expect(page.locator(".st-results h1")).toHaveText("Урок завершён!");
}

test("habitat saves space, reacts and grants the daily reserve exactly once", async ({
  page,
}) => {
  await page.goto("/learn");
  await expect(page.locator(".habitat-scene")).toBeVisible();
  await page.locator("[data-space-choice=orbit]").click();
  await page.reload();
  await expect(page.locator(".habitat-scene")).toHaveAttribute(
    "data-space",
    "orbit",
  );
  await page.locator("[data-habitat-pose=wave]").click();
  await expect(page.locator("#pet-bubble")).toContainText("Рад тебя видеть");
  await page.locator("#st-daily-gift").click();
  await expect(page.locator("#st-daily-gift")).toBeDisabled();
  await page.reload();
  await expect(page.locator("#st-daily-gift")).toBeDisabled();
  const s = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("skilltwin:v2:local")),
  );
  expect(s.dailyGifts).toHaveLength(1);
});
for (const course of ["finance", "business"])
  test(`${course} has real theory, exercises and an accessible lesson`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/courses/" + course + "/lesson/1");
    await expect(page.locator("#study-next")).toBeVisible();
    await expect(page.locator(".st-study-hero h1")).not.toBeEmpty();
    const c = courses.find((c) => c.id === course),
      l = c.modules[0].lessons[0];
    await theory(page, c, l);
    await quiz(page, l);
    await practice(page, c, l);
    await page.locator("#lesson-chest").click();
    const journal = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("skilltwin:v2:local")),
    );
    expect(journal.rewards[course + ":1"].chest).toBe(true);
    if (course === "finance") {
      await mkdir("artifacts/screenshots/expedition", { recursive: true });
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const [device, width, height] of [
        ["desktop", 1440, 1050],
        ["mobile", 390, 844],
      ]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(async () => {
          document.activeElement?.blur();
          await Promise.allSettled(
            document
              .getAnimations()
              .filter((a) => a.effect?.getTiming().iterations !== Infinity)
              .map((a) => a.finished),
          );
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
          scrollTo(0, 0);
        });
        await page.screenshot({
          path: `artifacts/screenshots/expedition/rewards-${device}.png`,
          fullPage: true,
        });
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
    }
    await page.goto("/courses");
    await page
      .locator("#catalog-search")
      .fill(
        course === "finance"
          ? "Финансовая грамотность"
          : "Бизнес и предпринимательство",
      );
    await expect(page.locator(".st-course-card:not(.is-soon)")).toHaveCount(1);
  });
