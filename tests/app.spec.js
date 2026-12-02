import { test, expect } from "@playwright/test";
import { courses } from "../courses.js";
import { full } from "../lesson-content.js";
const state = (page) =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem("skilltwin:v2:local") || "{}"),
  );
async function open(page, url = "/learn") {
  await page.goto(url);
  await expect(page.locator(".st-app")).toBeVisible();
}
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

test("fresh dashboard, real recommendations, navigation and history", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page);
  await expect(page.locator(".st-continue-progress small")).toHaveText(
    "0 / 14",
  );
  await expect(page.locator("[data-daily-minutes]")).toContainText("0");
  await page.locator('.st-sidebar nav a[href="/courses"]').click();
  await expect(page.locator(".st-course-card:not(.is-soon)")).toHaveCount(12);
  await page.locator("#catalog-search").fill("python");
  await expect(page.locator(".st-course-card")).toHaveCount(1);
  await page.locator('[data-course="python"]').click();
  await expect(page.locator(".st-continue h3")).toHaveText("Python за 21 день");
  await page.goBack();
  await expect(page.locator("#catalog-search")).toBeVisible();
  expect(errors).toEqual([]);
});

test("profile and character preferences survive refresh; every motion and turn works", async ({
  page,
}) => {
  await open(page, "/profile");
  await page.locator("[name=name]").fill("Дарья");
  await page.locator("[name=goal]").selectOption("15");
  await page.locator("#st-course").selectOption("python");
  await page.locator("#st-profile-form button").click();
  await page.reload();
  await expect(page.locator("[name=name]")).toHaveValue("Дарья");
  await expect(page.locator("[name=goal]")).toHaveValue("15");
  await page.locator('.st-sidebar nav a[href="/companion"]').click();
  for (const pose of [
    "wave",
    "walk",
    "sleep",
    "cheer",
    "dance",
    "think",
    "stretch",
    "sit",
    "point",
    "cross",
    "jump",
    "bow",
    "idle",
  ]) {
    await page
      .locator(`[data-pose="${pose}"]`)
      .filter({ hasText: /./ })
      .click();
    await expect(
      page.locator(`[data-pose="${pose}"].st-motion-button`),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await page.locator("#twin-right").click();
  await page.locator("#twin-left").click();
  await page.locator("#twin-front").click();
  await page.locator("[name=twinName]").fill("Снежок");
  await page.locator("[name=twinStyle]").selectOption("gentle");
  await page.locator("#twin-form button").click();
  await page.reload();
  await expect(page.locator("[name=twinName]")).toHaveValue("Снежок");
  await expect(page.locator("[name=twinStyle]")).toHaveValue("gentle");
  expect((await state(page)).twinAngle).toBe(0);
  await page.locator("[data-character]").press("Enter");
  await expect(page.locator("#pet-bubble")).toContainText("здорово");
});

test("fitting is free, low balance is handled, gift cannot be claimed twice", async ({
  page,
}) => {
  await open(page, "/shop");
  const before = await state(page);
  await page.locator("[data-try=hoodie]").click();
  expect((await state(page)).shopSpent).toBe(before.shopSpent);
  await page.locator("#confirm-purchase").click();
  await expect(page.locator("#fitting-note")).toContainText("не хватает");
  expect((await state(page)).shopOwned).toBeUndefined();
  await page.locator("#cancel-look").click();
  await page.locator("#st-daily-gift").click();
  await expect(page.locator("#st-daily-gift")).toBeDisabled();
  expect((await state(page)).dailyGifts.length).toBe(1);
  await page.reload();
  await expect(page.locator("#st-daily-gift")).toBeDisabled();
  await page.locator("[data-try=scarf]").click();
  await page.locator("#save-look").click();
  expect((await state(page)).twinAccessory).toBe("scarf");
  await page.locator("[data-remove-slot=accessory]").click();
  await page.locator("#save-look").click();
  expect((await state(page)).twinAccessory).toBe("none");
  await page.reload();
  expect((await state(page)).twinAccessory).toBe("none");
});

test("complete AI lesson, keep draft, receive one reward, buy glasses and keep cloud-compatible journal", async ({
  page,
}) => {
  const c = courses[0],
    l = c.modules[0].lessons[0];
  await open(page, "/lesson/1");
  await theory(page, c, l);
  await quiz(page, l);
  await page
    .locator("#lesson-draft")
    .fill("Черновик не должен исчезать после перезагрузки.");
  await page.reload();
  await theory(page, c, l);
  await quiz(page, l);
  await expect(page.locator("#lesson-draft")).toHaveValue(
    "Черновик не должен исчезать после перезагрузки.",
  );
  await practice(page, c, l);
  await page.locator("#lesson-chest").click();
  await expect(page.locator(".st-chest h2")).toHaveText("Сундук открыт!");
  let s = await state(page);
  expect(s.rewards["ai:1"]).toEqual({
    answers: [0, 1, 2],
    finished: true,
    chest: true,
  });
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("skilltwin:v1:progress")).completed,
    ),
  ).toContain(1);
  await page.locator('.st-sidebar nav a[href="/shop"]').click();
  await expect(page.locator(".st-shop-balance b")).toHaveText("40");
  await page.locator("[data-try=glasses]").click();
  await page.locator("#confirm-purchase").click();
  await expect(page.locator(".st-shop-balance b")).toHaveText("10");
  await page.reload();
  s = await state(page);
  expect(s.twinGlasses).toBe("glasses");
  expect(s.shopSpent).toBe(30);
  await page.locator("[data-try=glasses]").click();
  await page.locator("#save-look").click();
  expect((await state(page)).shopSpent).toBe(30);
  await open(page, "/lesson/1");
  await theory(page, c, l);
  await quiz(page, l);
  await practice(page, c, l);
  expect((await state(page)).rewards["ai:1"]).toEqual({
    answers: [0, 1, 2],
    finished: true,
    chest: true,
  });
  await page.locator('.st-sidebar nav a[href="/achievements"]').click();
  await expect(page.locator(".st-achievement-card.earned")).toHaveCount(2);
});

test("non-AI lesson retains its material and writes the original enrollment schema", async ({
  page,
}) => {
  const c = courses.find((c) => c.id === "python"),
    l = c.modules[0].lessons[0];
  await open(page, "/courses/python/lesson/1");
  await theory(page, c, l);
  await quiz(page, l);
  await practice(page, c, l);
  await page.locator("#lesson-chest").click();
  expect((await state(page)).rewards["python:1"]).toEqual({
    answers: [0],
    finished: true,
    chest: true,
  });
  const track = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("skilltwin:v1:courses")).enrollments
        .python.lessons["1"],
  );
  expect(track.completedAt).toBeTruthy();
  expect(track.quizPassed).toBe(true);
  expect(track.submitted.length).toBeGreaterThan(20);
});

test("quick practice explains mistakes, preserves best XP and recommends real review", async ({
  page,
}) => {
  await open(page, "/quick");
  const l = courses[0].modules[0].lessons[0];
  for (const [i, q] of l.quiz.entries()) {
    await page
      .locator(
        `[data-option="${i === 0 ? (q.correct + 1) % q.options.length : q.correct}"]`,
      )
      .click();
    await page.locator("#st-check").click();
    await expect(page.locator(".st-feedback")).toContainText(q.explanation);
    await page.locator("#st-next").click();
  }
  expect((await state(page)).practice["ai:1"].best).toBe(2);
  await page.locator("#st-repeat").click();
  for (const q of l.quiz) {
    await page.locator(`[data-option="${q.correct}"]`).click();
    await page.locator("#st-check").click();
    await page.locator("#st-next").click();
  }
  expect((await state(page)).practice["ai:1"].best).toBe(3);
  await expect(page.locator(".st-results h2")).toHaveText("+5 XP");
  await page.locator("#st-repeat").click();
  for (const q of l.quiz) {
    await page.locator(`[data-option="${q.correct}"]`).click();
    await page.locator("#st-check").click();
    await page.locator("#st-next").click();
  }
  await expect(page.locator(".st-results h2")).toHaveText("+0 XP");
});

test("audio settings, mentoring and saved work buttons respond", async ({
  page,
}) => {
  await open(page);
  await page.locator("#st-audio-toggle").click();
  await expect(page.locator("#st-audio-panel")).toBeVisible();
  await page.locator("#st-effects").uncheck();
  await page.locator("#st-music").check();
  await page.locator("#st-audio-close").click();
  await page.reload();
  await page.locator("#st-audio-toggle").click();
  await expect(page.locator("#st-effects")).not.toBeChecked();
  await expect(page.locator("#st-music")).toBeChecked();
  await open(page, "/mentor");
  await page.locator("#mentor-show").click();
  await expect(page.locator("#mentor-help")).toContainText("Что такое AI");
  await open(page, "/practice");
  await expect(
    page.getByRole("heading", { name: "Пока нет работ" }),
  ).toBeVisible();
});

test("3D mounts once, releases resources on route changes and respects pause", async ({
  page,
}) => {
  await open(page, "/companion");
  await expect(page.locator("[data-character]")).toHaveAttribute(
    "data-render",
    "webgl",
  );
  const initial = await page.evaluate(async () =>
    (await import("/character-loader.js")).characterDiagnostics(),
  );
  expect(initial.textures).toBe(1);
  for (let i = 0; i < 6; i++) {
    await page.locator('.st-sidebar nav a[href="/shop"]').click();
    await page.locator('.st-sidebar nav a[href="/companion"]').click();
  }
  await expect(page.locator("canvas")).toHaveCount(1);
  const after = await page.evaluate(async () =>
    (await import("/character-loader.js")).characterDiagnostics(),
  );
  expect(after.geometries).toBeLessThanOrEqual(initial.geometries + 1);
  expect(after.textures).toBe(1);
  await page.locator("#twin-motion").click();
  await expect(page.locator("#twin-motion")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator('.st-sidebar nav a[href="/courses"]').click();
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(
    (
      await page.evaluate(async () =>
        (await import("/character-loader.js")).characterDiagnostics(),
      )
    ).mounted,
  ).toBe(false);
});

test("fallback remains animated and can preview equipment without a GPU", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith("webgl") ? null : orig.call(this, type, ...args);
    };
  });
  await open(page, "/shop");
  await expect(page.locator("[data-character]")).toHaveAttribute(
    "data-render",
    "vector",
  );
  await page.locator("[data-try=headphones]").click();
  await expect(page.locator("[data-vb-headphones]")).toBeVisible();
  expect((await state(page)).shopSpent).toBeUndefined();
  const before = await page.locator(".vb-body").getAttribute("transform");
  await page.waitForTimeout(200);
  expect(await page.locator(".vb-body").getAttribute("transform")).not.toBe(
    before,
  );
  await page.locator("#cancel-look").click();
  await expect(page.locator("[data-vb-headphones]")).not.toBeVisible();
});

for (const width of [360, 390, 768, 1024, 1440])
  test(`responsive ${width}px: core screens have no horizontal overflow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const url of [
      "/learn",
      "/courses",
      "/shop",
      "/companion",
      "/profile",
      "/progress",
      "/achievements",
      "/lesson/1",
      "/quick",
      "/account",
    ]) {
      await page.goto(url);
      await expect(
        page.locator(url === "/account" ? ".st-auth-page" : ".st-app"),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        url,
      ).toBe(true);
    }
  });

test("daily goals count active study time and stop after inactivity", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await open(page, "/lesson/1");
  await expect(page.locator("#study-next")).toBeVisible();
  await page.locator("h1").click();
  await page.clock.runFor(65000);
  const first = await state(page);
  expect(
    Object.values(first.studySeconds || {}).reduce((s, n) => s + n, 0),
  ).toBeGreaterThanOrEqual(60);
  await page.clock.fastForward(120000);
  const stopped = await state(page);
  expect(
    Object.values(stopped.studySeconds).reduce((s, n) => s + n, 0),
  ).toBeLessThan(80);
  await page.locator(".st-back").click();
  await expect(page.locator("[data-daily-minutes]")).toContainText("1");
  const before = await state(page);
  await page.clock.runFor(10000);
  expect((await state(page)).studySeconds).toEqual(before.studySeconds);
});

test("a storage failure cannot charge a purchase or claim the daily gift", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "skilltwin:v2:local",
      JSON.stringify({
        rewards: { "ai:1": { answers: [0], finished: true, chest: true } },
      }),
    );
  });
  await open(page, "/shop");
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "skilltwin:v2:local")
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      return original.call(this, k, v);
    };
  });
  await page.locator("[data-try=glasses]").click();
  await page.locator("#confirm-purchase").click();
  await expect(page.locator("#fitting-note")).toContainText(
    "Монеты не списаны",
  );
  expect((await state(page)).shopSpent).toBeUndefined();
  await page.locator("#st-daily-gift").click();
  await expect(page.locator("#st-daily-gift")).toBeEnabled();
  expect((await state(page)).dailyGifts).toBeUndefined();
});
