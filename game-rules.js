import { dailyRewards } from "./daily-tasks.js";
// Additive release data lives inside skilltwin:v2:local, already scoped by cloud.js.
export const wardrobe = [
  {
    id: "none",
    name: "Белый мишка",
    type: "outfit",
    price: 0,
    tone: "cream",
    description: "Твин, каким ты его знаешь",
  },
  {
    id: "hoodie",
    name: "Лавандовое худи",
    type: "outfit",
    price: 65,
    tone: "purple",
    description: "Мягкость на каждый день",
  },
  {
    id: "cap",
    name: "Кепка исследователя",
    type: "hat",
    price: 45,
    tone: "purple",
    description: "Для больших открытий",
  },
  {
    id: "beanie",
    name: "Мятная шапка",
    type: "hat",
    price: 40,
    tone: "mint",
    description: "Уют даже на Северном полюсе",
  },
  {
    id: "headphones",
    name: "На своей волне",
    type: "headphones",
    price: 55,
    tone: "peach",
    description: "Любимый плейлист всегда рядом",
  },
  {
    id: "glasses",
    name: "Круглые очки",
    type: "glasses",
    price: 30,
    tone: "cream",
    description: "Вижу цель, изучаю детали",
  },
  {
    id: "scarf",
    name: "Первый шарф",
    type: "accessory",
    price: 0,
    tone: "purple",
    description: "Наш подарок в начале пути",
  },
  {
    id: "backpack",
    name: "Рюкзак открытий",
    type: "accessory",
    price: 50,
    tone: "mint",
    description: "Для знаний и приключений",
  },
  {
    id: "badge",
    name: "Звезда знаний",
    type: "accessory",
    price: 70,
    tone: "peach",
    description: "Коллекционный значок",
  },
  {
    id: "sneakers",
    name: "Тихие кеды",
    type: "shoes",
    price: 40,
    tone: "cream",
    description: "Маленькими шагами к мечте",
  },
];
export const equipmentKeys = {
  outfit: "twinOutfit",
  hat: "twinHat",
  glasses: "twinGlasses",
  headphones: "twinHeadphones",
  accessory: "twinAccessory",
  shoes: "twinShoes",
  color: "twinColor",
};
export function owns(state, id) {
  return (
    ["none", "charcoal", "scarf"].includes(id) ||
    (state.shopOwned || []).includes(id)
  );
}
export function balance(state) {
  const earned = Object.values(state.rewards || {}).reduce(
    (a, r) =>
      a +
      5 * (r.answers || []).length +
      (r.finished ? 10 : 0) +
      (r.chest ? 15 : 0),
    0,
  );
  return Math.max(
    0,
    earned +
      dailyRewards(state).coins +
      10 * (state.dailyGifts?.length || 0) -
      (state.shopSpent || 0),
  );
}
export function buyAndEquip(state, item) {
  if (!item || !equipmentKeys[item.type])
    return { ok: false, reason: "Предмет не найден." };
  if (!owns(state, item.id) && balance(state) < item.price)
    return {
      ok: false,
      reason: "Пока не хватает монет. Пройди урок — Твин подождёт.",
    };
  return {
    ok: true,
    state: {
      ...state,
      shopOwned: owns(state, item.id)
        ? state.shopOwned || []
        : [...(state.shopOwned || []), item.id],
      shopSpent:
        (state.shopSpent || 0) + (owns(state, item.id) ? 0 : item.price),
      [equipmentKeys[item.type]]: item.id,
    },
  };
}
export function bestStreak(dates) {
  let best = 0,
    run = 0,
    previous = null;
  for (const d of [...new Set(dates)].sort()) {
    const n = Date.parse(d + "T12:00:00Z");
    if (!Number.isFinite(n)) continue;
    run = previous !== null && n - previous === 86400000 ? run + 1 : 1;
    previous = n;
    best = Math.max(best, run);
  }
  return best;
}
export function dailySeconds(state, date) {
  return Math.max(0, Number(state.studySeconds?.[date]) || 0);
}
export function achievementList({
  completed = 0,
  chests = 0,
  dates = [],
  owned = [],
  xp = 0,
  courses = 0,
}) {
  return [
    {
      id: "first",
      name: "Первый шаг",
      description: "Заверши первый урок",
      icon: "flag",
      value: completed,
      target: 1,
      tone: "purple",
    },
    {
      id: "chest",
      name: "Маленькое сокровище",
      description: "Открой сундук за урок",
      icon: "gift",
      value: chests,
      target: 1,
      tone: "peach",
    },
    {
      id: "five",
      name: "Вхожу во вкус",
      description: "Пройди 5 уроков",
      icon: "learn",
      value: completed,
      target: 5,
      tone: "mint",
    },
    {
      id: "days",
      name: "В своём ритме",
      description: "Учись в 3 любых дня",
      icon: "sun",
      value: dates.length,
      target: 3,
      tone: "peach",
    },
    {
      id: "week",
      name: "На одной волне",
      description: "Собери серию из 7 дней",
      icon: "flame",
      value: bestStreak(dates),
      target: 7,
      tone: "purple",
    },
    {
      id: "style",
      name: "Свой стиль",
      description: "Собери 3 предмета из магазина",
      icon: "shop",
      value: owned.length,
      target: 3,
      tone: "mint",
    },
    {
      id: "level",
      name: "Растём вместе",
      description: "Получи 300 XP вместе с Твином",
      icon: "star",
      value: xp,
      target: 300,
      tone: "purple",
    },
    {
      id: "course",
      name: "Новые горизонты",
      description: "Заверши один курс",
      icon: "award",
      value: courses,
      target: 1,
      tone: "peach",
    },
  ].map((a) => ({
    ...a,
    earned: a.value >= a.target,
    progress: Math.min(1, a.value / a.target),
  }));
}

// Preserve recorded calendar dates; convert timestamped completions to the viewer's local day.
export function activityDay(value) {
  if (typeof value !== "string" || !value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(value);
  return Number.isFinite(d.getTime())
    ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
    : null;
}
