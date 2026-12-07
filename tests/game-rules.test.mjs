import { test } from "node:test";
import assert from "node:assert/strict";
import {
  balance,
  buyAndEquip,
  wardrobe,
  bestStreak,
  achievementList,
  dailySeconds,
} from "../game-rules.js";
import { courses } from "../courses.js";
import { full } from "../lesson-content.js";
test("retains every course, lesson and graded answer", () => {
  assert.equal(courses.length, 14);
  let count = 0;
  for (const c of courses)
    for (const l of c.modules.flatMap((m) => m.lessons)) {
      count++;
      assert.ok(l.quiz.length);
      for (const q of l.quiz) {
        assert.ok(q.options[q.correct]);
        assert.ok(q.explanation);
      }
      const detail = c.legacy
        ? full.ai.find((d) => String(d.day) === l.id)
        : full.courses
            .find((d) => d.id === c.id)
            ?.modules.flatMap((m) => m.lessons)
            .find((d) => d.id === l.id);
      assert.ok(detail, `${c.id}/${l.id} full material`);
    }
  assert.equal(count, 160);
});
test("balance derives from the existing v3 journal and spending", () => {
  assert.equal(
    balance({
      rewards: { "ai:1": { answers: [0, 1, 2], finished: true, chest: true } },
      dailyGifts: ["2026-11-28"],
      shopSpent: 30,
    }),
    20,
  );
});
test("insufficient funds leave inventory, equipment and balance unchanged", () => {
  const state = { rewards: {}, shopSpent: 0, shopOwned: [] };
  const before = JSON.stringify(state);
  assert.equal(
    buyAndEquip(
      state,
      wardrobe.find((i) => i.id === "hoodie"),
    ).ok,
    false,
  );
  assert.equal(JSON.stringify(state), before);
});
test("a purchase charges once; re-equipping is free", () => {
  const item = wardrobe.find((i) => i.id === "glasses");
  const initial = {
    rewards: { x: { answers: [0], finished: true, chest: true } },
  };
  const first = buyAndEquip(initial, item);
  assert.equal(first.ok, true);
  assert.equal(balance(first.state), 0);
  assert.deepEqual(first.state.shopOwned, ["glasses"]);
  assert.equal(first.state.twinGlasses, "glasses");
  const second = buyAndEquip(first.state, item);
  assert.equal(second.ok, true);
  assert.equal(second.state.shopSpent, 30);
  assert.equal(second.state.shopOwned.length, 1);
  assert.equal(initial.shopSpent, undefined);
});
test("free starter scarf is equipable without granting money", () => {
  const r = buyAndEquip(
    {},
    wardrobe.find((i) => i.id === "scarf"),
  );
  assert.equal(r.ok, true);
  assert.equal(balance(r.state), 0);
  assert.equal(r.state.twinAccessory, "scarf");
});
test("best historical streak survives pauses, DST and duplicate dates", () => {
  assert.equal(
    bestStreak([
      "2026-03-28",
      "2026-03-29",
      "2026-03-30",
      "2026-03-30",
      "2026-04-11",
    ]),
    3,
  );
});
test("achievements reward learning and keep historical streaks permanently", () => {
  const a = achievementList({
    completed: 5,
    chests: 1,
    dates: [
      "2025-01-01",
      "2025-01-02",
      "2025-01-03",
      "2025-01-04",
      "2025-01-05",
      "2025-01-06",
      "2025-01-07",
    ],
    owned: ["cap", "hoodie", "glasses"],
    xp: 300,
    courses: 1,
  });
  assert.equal(a.filter((x) => x.earned).length, 8);
  assert.ok(a.every((x) => x.progress === 1));
});
test("a fresh account has no invented activity or achievements", () => {
  assert.equal(dailySeconds({}, "2026-11-28"), 0);
  assert.ok(achievementList({}).every((x) => !x.earned && x.value === 0));
});
