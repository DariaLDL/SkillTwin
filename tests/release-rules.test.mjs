import { test } from "node:test";
import assert from "node:assert/strict";
import {
  recordDailyActivity,
  tasksForDate,
  claimDailyTask,
  dailyRewards,
} from "../daily-tasks.js";
import { balance, buyAndEquip, wardrobe } from "../game-rules.js";
import { avatarMarkup, avatars } from "../avatars.js";
const date = "2026-11-30";
test("daily questions are deduplicated across lesson and practice", () => {
  let s = { goal: 10 };
  s = recordDailyActivity(s, date, "answers", "ai:1:0");
  const same = recordDailyActivity(s, date, "answers", "ai:1:0");
  assert.equal(same, s);
  assert.equal(tasksForDate(s, date).find((t) => t.id === "answers").value, 1);
  assert.equal(claimDailyTask(s, date, "answers").ok, false);
});
test("daily claims add currency once and can be spent in the real wardrobe", () => {
  let s = {
    goal: 5,
    rewards: { old: { answers: [0], finished: true, chest: true } },
    legacyField: { safe: true },
  };
  for (let i = 0; i < 3; i++)
    s = recordDailyActivity(s, date, "answers", "python:1:" + i);
  const before = structuredClone(s),
    claim = claimDailyTask(s, date, "answers");
  assert.equal(claim.ok, true);
  assert.deepEqual(s, before);
  assert.equal(balance(claim.state), 35);
  assert.equal(claimDailyTask(claim.state, date, "answers").ok, false);
  assert.deepEqual(dailyRewards(claim.state), { coins: 5, xp: 5, count: 1 });
  const purchase = buyAndEquip(
    claim.state,
    wardrobe.find((i) => i.id === "glasses"),
  );
  assert.equal(purchase.ok, true);
  assert.equal(balance(purchase.state), 5);
  assert.deepEqual(purchase.state.legacyField, { safe: true });
});
test("daily goals use active seconds and retain the goal agreed on that day", () => {
  let s = recordDailyActivity({ goal: 15 }, date, "answers", "ai:1:0");
  s = { ...s, goal: 5, studySeconds: { [date]: 600 } };
  let task = tasksForDate(s, date).find((t) => t.id === "minutes");
  assert.equal(task.target, 900);
  assert.equal(task.ready, false);
  s.studySeconds[date] = 900;
  assert.equal(claimDailyTask(s, date, "minutes").ok, true);
});
test("new days start fresh and keep all earned rewards", () => {
  let s = recordDailyActivity({}, date, "lessons", "ai:1");
  s = claimDailyTask(s, date, "lesson").state;
  assert.equal(
    tasksForDate(s, "2026-12-01").every((t) => !t.claimed && !t.ready),
    true,
  );
  assert.equal(dailyRewards(s).coins, 10);
  assert.equal(balance(s), 10);
});
test("unknown and duplicate claim ids cannot inflate rewards", () => {
  assert.deepEqual(
    dailyRewards({
      dailyTasks: { [date]: { claimed: ["answers", "answers", "invented"] } },
    }),
    { coins: 5, xp: 5, count: 1 },
  );
  assert.equal(claimDailyTask({}, date, "invented").ok, false);
});
test("old progress without daily records keeps its original balance", () => {
  const s = {
    shopOwned: ["hoodie"],
    shopSpent: 65,
    dailyGifts: [date],
    rewards: { old: { answers: [0, 1, 2], finished: true, chest: true } },
  };
  assert.equal(balance(s), 0);
  assert.equal(
    tasksForDate(s, date).every((t) => t.value === 0),
    true,
  );
  assert.deepEqual(dailyRewards(s), { coins: 0, xp: 0, count: 0 });
});
test("avatars provide real local SVG and escape untrusted initials", () => {
  for (const a of avatars) assert.match(avatarMarkup(a.id, "Дарья"), /^<svg/);
  assert.match(avatarMarkup("initials", "<script>"), /&lt;/);
  assert.doesNotMatch(avatarMarkup("missing", "<script>"), /<script>/);
  assert.match(avatarMarkup("polar", "Дарья"), /ellipse/);
});

test("every original animation id remains available alongside sleep", async () => {
  const { motions } = await import("../character-motions.js");
  // Frozen IDs from the original studio, retained after removing its unused renderer.
  const originalIds = [
    "idle",
    "wave",
    "think",
    "sit",
    "cheer",
    "point",
    "cross",
    "walk",
    "jump",
    "dance",
    "bow",
    "stretch",
  ];
  for (const id of originalIds) assert.ok(motions[id], id);
  assert.ok(motions.sleep);
});

test("timestamped activity uses the local calendar without shifting date-only history", async () => {
  const { activityDay } = await import("../game-rules.js"),
    previous = process.env.TZ;
  try {
    process.env.TZ = "Europe/Moscow";
    assert.equal(activityDay("2026-11-29T23:30:00.000Z"), "2026-11-30");
    assert.equal(activityDay("2026-11-29"), "2026-11-29");
    assert.equal(activityDay("invalid"), null);
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test("progress snapshots cache only unchanged reads and recover on a new revision", async () => {
  const { createProgressReader } = await import("../progress-cache.js");
  let raw = '{"completed":[1]}',
    parses = 0;
  const reader = createProgressReader(
    () => raw,
    (s) => {
      parses++;
      return JSON.parse(s);
    },
  );
  const first = reader("progress");
  assert.equal(reader("progress"), first);
  assert.equal(parses, 1);
  raw = '{"completed":[1,2]}';
  assert.deepEqual(reader("progress").completed, [1, 2]);
  assert.deepEqual(first.completed, [1]);
  assert.equal(parses, 2);
  raw = "broken";
  assert.deepEqual(reader("progress"), {});
  raw = '{"completed":[3]}';
  assert.deepEqual(reader("progress").completed, [3]);
});
