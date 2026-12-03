import { createProgressReader } from "./progress-cache.js";
import { installIPhoneLayout } from "./iphone-layout.js";
import { avatars, avatarMarkup } from "./avatars.js";
import {
  tasksForDate,
  recordDailyActivity,
  claimDailyTask,
  dailyRewards,
} from "./daily-tasks.js";
import {
  sound,
  audioSettings,
  setAudio,
  installAudio,
} from "./game-audio.js?v=300";
import { bearSVG } from "./bear-fallback.js";
import { styles } from "./companion-personality.js";
import {
  mountCharacter,
  disposeCharacter,
  motions,
} from "./character-loader.js";
import {
  wardrobe,
  equipmentKeys,
  owns,
  buyAndEquip,
  bestStreak,
  dailySeconds,
  achievementList,
  activityDay,
} from "./game-rules.js";
import { cloudState } from "./cloud.js";
import { courses } from "./courses.js";
import { normalizePath, pageMetadata, updateMetadata } from "./seo.js";
let full = null,
  lessonContentPromise = null;
async function loadLessonContent() {
  if (full) return true;
  if (!lessonContentPromise) {
    let timer;
    lessonContentPromise = Promise.race([
      import("./lesson-content.js").then((m) => {
        full = m.full;
        return true;
      }),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(false), 12000);
      }),
    ])
      .catch(() => false)
      .finally(() => clearTimeout(timer));
  }
  return lessonContentPromise;
}
function awaitLessonContent() {
  const requestedPath = path;
  shell(
    `<div class="st-card"><h1>Открываем учебные материалы</h1><p role="status">Загружаем урок и практику…</p><a class="st-outline" href="${esc(location.pathname)}?retry=1">Повторить загрузку</a></div>`,
  );
  loadLessonContent().then((ok) => {
    if (path !== requestedPath) return;
    if (ok) render();
    else
      shell(
        `<div class="st-card"><h1>Материалы не загрузились</h1><p>Проверь соединение и повтори загрузку. Твой прогресс сохранён.</p><a class="st-button" href="${esc(location.pathname)}?retry=1">Повторить загрузку</a></div>`,
      );
  });
}
const root = document.querySelector("#root"),
  key = "skilltwin:v2:local";
let path = normalizePath(location.pathname);
const read = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
let state = {
  name: "",
  course: "ai",
  goal: 10,
  practice: {},
  days: [],
  rewards: {},
  ...read(key, {}),
};
const save = () => {
  try {
    localStorage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
};
// A deterministic, per-task ledger. Balances are derived, not incremented separately.
const rewardKey = (c, l) => `${c.id}:${l.id}`;
const rewards = () => Object.values(state.rewards || {});
const wallet = () => {
  const earned = rewards().reduce(
    (a, r) => ({
      coins:
        a.coins +
        5 * (r.answers || []).length +
        (r.finished ? 10 : 0) +
        (r.chest ? 15 : 0),
      gems: a.gems + (r.finished ? 2 : 0) + (r.chest ? 3 : 0),
      chests: a.chests + Number(!!r.chest),
      pending: a.pending + Number(!!r.finished && !r.chest),
    }),
    { coins: 0, gems: 0, chests: 0, pending: 0 },
  );
  return {
    ...earned,
    coins: Math.max(
      0,
      earned.coins +
        dailyRewards(state).coins +
        10 * (state.dailyGifts?.length || 0) -
        (state.shopSpent || 0),
    ),
  };
};
const rewardFor = (c, l) =>
  state.rewards?.[rewardKey(c, l)] || {
    answers: [],
    finished: false,
    chest: false,
  };
function grant(c, l, kind, index) {
  const k = rewardKey(c, l),
    old = rewardFor(c, l);
  let r = { ...old, answers: [...(old.answers || [])] };
  if (kind === "answer") {
    if (r.answers.includes(index) || old.finished) return false;
    r.answers.push(index);
  } else if (kind === "finish") {
    if (r.finished) return false;
    r.finished = true;
  } else if (kind === "chest") {
    if (!r.finished || r.chest || !done(c, l)) return false;
    r.chest = true;
  } else return false;
  const prev = state.rewards;
  state.rewards = { ...prev, [k]: r };
  if (!save()) {
    state.rewards = prev;
    return false;
  }
  return true;
}
const coin = () =>
  `<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><circle cx="16" cy="17" r="13" fill="#c77b19"/><circle cx="16" cy="14.5" r="12" fill="#ffcf50" stroke="#f3a92e" stroke-width="2"/><circle cx="16" cy="14.5" r="8.5" fill="none" stroke="#ffec9e" stroke-width="1.7"/><path d="m16 8 2.2 4.1 4.6.6-3.4 3.3.9 4.5-4.3-2.2-4.3 2.2.9-4.5-3.4-3.3 4.6-.6Z" fill="#dc9220"/></svg>`;
const gem = () =>
  `<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path d="M7 5h18l6 10-15 14L1 15Z" fill="#8a60ec"/><path d="m7 5 5 10h8l5-10Z" fill="#c8b2ff"/><path d="M1 15h11l4 14Z" fill="#a58bfa"/><path d="M31 15H20l-4 14Z" fill="#6442c3"/><path d="m12 15 4 14 4-14Z" fill="#9676f1"/><path d="m7 5-6 10h11Z" fill="#e0d5ff"/></svg>`;
const walletHTML = () =>
  `<div class="st-wallet" aria-label="Игровой баланс"><span class="st-wallet-coin" title="Монеты">${coin()}<b>${wallet().coins}</b></span><span class="st-wallet-gem" title="Кристаллы">${gem()}<b>${wallet().gems}</b></span></div>`;
const twinPalette = [
  { id: "charcoal", name: "Белый мишка", color: "#f7f6ff", price: 0 },
  { id: "lavender", name: "Лаванда", color: "#8b70e8", price: 30 },
  { id: "mint", name: "Мята", color: "#48b9a6", price: 35 },
  { id: "peach", name: "Персик", color: "#ed917c", price: 40 },
  { id: "sky", name: "Небо", color: "#5898de", price: 45 },
  { id: "rose", name: "Роза", color: "#d975ad", price: 50 },
];
const twinClothes = [
  { id: "none", name: "Без одежды", type: "outfit", price: 0, icon: "◌" },
  { id: "hoodie", name: "Худи", type: "outfit", price: 65, icon: "▣" },
  { id: "sneakers", name: "Кроссовки", type: "shoes", price: 40, icon: "⌁" },
  { id: "cap", name: "Кепка", type: "hat", price: 45, icon: "⌒" },
  { id: "glasses", name: "Очки", type: "glasses", price: 30, icon: "◉" },
];
const ownedItem = (id) =>
  id === "none" || id === "charcoal" || (state.shopOwned || []).includes(id);
const twinColor = () =>
  twinPalette.find((x) => x.id === state.twinColor)?.color || "#f7f6ff";
const equipped = (type) =>
  state[equipmentKeys[type]] || (type === "accessory" ? "scarf" : "none");
const outfitOverlay = () => {
  let h = "";
  if (equipped("outfit") === "hoodie")
    h +=
      '<path d="M61 96Q90 83 119 96L123 132L113 149H68L57 132Z" fill="#eee5ff" stroke="#ad91e6" stroke-width="3"/><path d="M78 100L90 111 102 100M86 111v12M94 111v12" stroke="#ac8edc" stroke-width="3" fill="none" stroke-linecap="round"/>';
  if (equipped("shoes") === "sneakers")
    h +=
      '<path d="M58 162h29l-4 15H61q-11 0-3-15ZM93 162h29q9 15-3 15H97Z" fill="#fefefe" stroke="#8d79bb" stroke-width="3"/>';
  if (equipped("hat") === "cap")
    h +=
      '<path d="M47 35Q51 5 91 6Q128 7 132 35L122 40H58Z" fill="#7959d9"/><path d="M68 37Q112 33 142 42Q128 53 91 48Z" fill="#6144b4"/>';
  if (equipped("glasses") === "glasses")
    h +=
      '<g stroke="#322a47" stroke-width="3" fill="#30283f" fill-opacity=".70"><rect x="60" y="45" width="27" height="20" rx="9"/><rect x="93" y="45" width="27" height="20" rx="9"/><path d="M87 52h6"/></g>';
  return h;
};
const dailyGiftReady = () =>
  !(state.dailyGifts || []).includes(day(new Date()));
const chestArt = () =>
  `<svg class="st-chest-art" viewBox="0 0 320 240" aria-hidden="true"><defs><linearGradient id="chest-gold" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#fff0ad"/><stop offset=".43" stop-color="#f7bc4c"/><stop offset="1" stop-color="#c47620"/></linearGradient><linearGradient id="chest-wood" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#8a5bdf"/><stop offset=".55" stop-color="#5936ab"/><stop offset="1" stop-color="#35236d"/></linearGradient><linearGradient id="chest-top" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#b8a0ff"/><stop offset=".5" stop-color="#8053db"/><stop offset="1" stop-color="#4f2da2"/></linearGradient><radialGradient id="chest-glow"><stop stop-color="#fff8c2"/><stop offset=".42" stop-color="#ffd66c" stop-opacity=".75"/><stop offset="1" stop-color="#ffd66c" stop-opacity="0"/></radialGradient></defs><ellipse cx="160" cy="215" rx="109" ry="12" fill="#34215e" opacity=".16"/><g class="st-chest-body"><path d="M61 128 84 116H239L259 130V195L239 211H80L61 195Z" fill="#312057"/><path d="M61 130H239V194Q239 207 226 207H75Q61 207 61 193Z" fill="url(#chest-wood)" stroke="#312057" stroke-width="4"/><path d="M239 132 259 123V193L239 207Z" fill="#42277f" stroke="#312057" stroke-width="3"/><path d="M65 139H235M65 179H235" stroke="#ad86f2" stroke-opacity=".28" stroke-width="3"/><path d="M80 131V205M216 131V205" stroke="#9d5b20" stroke-width="18"/><path d="M80 131V202M216 131V202" stroke="url(#chest-gold)" stroke-width="13"/><path d="M65 198H235" stroke="url(#chest-gold)" stroke-width="8"/><path d="M64 127H237L257 119L240 144H66Z" fill="#2e1b53"/></g><g class="st-chest-light"><ellipse cx="160" cy="108" rx="112" ry="89" fill="url(#chest-glow)"/><path d="M160 138 55 16 111 16ZM160 138 147 0 175 0ZM160 138 265 16 209 16Z" fill="#fff4b3" opacity=".8"/><ellipse cx="153" cy="133" rx="85" ry="10" fill="#fff9d8"/></g><g class="st-chest-lid"><path d="M61 132V104Q61 65 99 65H216Q251 65 259 105V123L239 137H61Z" fill="#442982" stroke="#302051" stroke-width="4"/><path d="M61 130V104Q61 65 99 65H201Q239 65 239 104V130Z" fill="url(#chest-top)" stroke="#302051" stroke-width="4"/><path d="M69 102Q70 75 101 75H199Q230 75 231 102" stroke="#d9c7ff" stroke-opacity=".45" stroke-width="5" fill="none"/><path d="M80 71V129M216 71V129" stroke="#a76929" stroke-width="18"/><path d="M80 71V129M216 71V129" stroke="url(#chest-gold)" stroke-width="13"/><path d="M61 129H239L258 120" stroke="url(#chest-gold)" stroke-width="10" stroke-linejoin="round"/></g><g class="st-chest-lock"><rect x="132" y="119" width="36" height="41" rx="9" fill="url(#chest-gold)" stroke="#9b6225" stroke-width="3"/><path d="m150 127 9 8-9 10-9-10Z" fill="#8054df" stroke="#4d2b9a" stroke-width="2"/><path d="M150 145v7" stroke="#74481c" stroke-width="4" stroke-linecap="round"/></g></svg>`;
const chestBurst = () =>
  `<div class="st-chest-burst" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<span class="st-burst-item" style="--dx:${[-104, -73, -36, 0, 40, 78, 108, -55, 60][i]}px;--dy:${[-76, -110, -143, -158, -143, -110, -76, -50, -50][i]}px;--spin:${[-38, 32, -22, 8, 25, -25, 48, 18, -18][i]}deg;--delay:${(i % 3) * 0.045}s">${i % 3 === 1 ? gem() : coin()}</span>`).join("")}${Array.from({ length: 8 }, (_, i) => `<i class="st-chest-star" style="--angle:${i * 45}deg"></i>`).join("")}</div>`;
const chestCard = (c, l, z) => {
  const r = rewardFor(c, l);
  if (!r.finished) return "";
  return `<section class="st-chest ${r.chest ? "opened" : ""}"><span class="st-eyebrow">НАГРАДА ЗА УРОК</span><div class="st-chest-stage">${r.chest ? `<div class="st-chest-visual">${chestArt()}${chestBurst()}</div>` : `<button type="button" class="st-chest-trigger" id="lesson-chest" aria-label="Открыть сундук">${chestArt()}</button>`}</div><h2>${r.chest ? "Сундук открыт!" : "Твой сундук готов"}</h2><p>${r.chest ? "Награды уже в твоём кошельке." : "Нажми на сундук, чтобы открыть его."}</p>${r.chest ? '<div class="st-loot st-chest-prize"><div>' + coin() + "<b>+15</b><small>монет</small></div><div>" + gem() + "<b>+3</b><small>кристалла</small></div></div>" : '<span class="st-chest-hint" aria-hidden="true">Нажми на сундук</span>'}<p id="chest-status" role="status"></p></section>`;
};
const lessonBuddy = (mood, message) =>
  `<div class="st-lesson-buddy ${mood}" role="status"><div class="st-buddy-motion">${bearHost({ hello: "wave", victory: "cheer", cheer: "cheer", think: "think" }[mood] || "idle")}<span class="st-buddy-spark" aria-hidden="true">✦</span></div><div><small>${esc(state.twinName || "Твин")}</small><p>${esc(message)}</p></div></div>`;
const courseGroups = {
  ai: "Нейросети",
  python: "Программирование",
  java: "Программирование",
  javascript: "Программирование",
  cpp: "Программирование",
  sql: "Программирование",
  web: "Программирование",
  marketing: "Бизнес",
  earnings: "Бизнес",
  analytics: "Аналитика и данные",
  "soft-skills": "Бизнес",
  design: "Креатив",
};
const catalogOrder = [
  "Нейросети",
  "Программирование",
  "Бизнес",
  "Аналитика и данные",
  "Креатив",
];
const extraCatalogCourses = [
  {
    id: "typescript",
    title: "TypeScript за 14 дней",
    group: "Программирование",
    level: "С нуля",
    symbol: "TS",
    description: "Типизация, интерфейсы и практичные приложения для фронтенда.",
    duration: "14 дней · 14 уроков",
    lessons: 14,
    status: "soon",
  },
  {
    id: "csharp",
    title: "C# за 14 дней",
    group: "Программирование",
    level: "С нуля",
    symbol: "C#",
    description: "Базовый синтаксис, ООП и первые приложения на C#.",
    duration: "14 дней · 14 уроков",
    lessons: 14,
    status: "soon",
  },
  {
    id: "go",
    title: "Go за 14 дней",
    group: "Программирование",
    level: "С нуля",
    symbol: "Go",
    description: "Язык для быстрых сервисов: функции, структуры и HTTP-основы.",
    duration: "14 дней · 14 уроков",
    lessons: 14,
    status: "soon",
  },
  {
    id: "php",
    title: "PHP за 14 дней",
    group: "Программирование",
    level: "С нуля",
    symbol: "PHP",
    description: "Серверная логика, формы и работа с данными для веба.",
    duration: "14 дней · 14 уроков",
    lessons: 14,
    status: "soon",
  },
  {
    id: "swift",
    title: "Swift за 14 дней",
    group: "Программирование",
    level: "С нуля",
    symbol: "Sw",
    description: "Основы iOS-разработки: переменные, структуры и интерфейсы.",
    duration: "14 дней · 14 уроков",
    lessons: 14,
    status: "soon",
  },
];
const twinVariants = {
  default: {
    1: [
      "Привет! Давай освоим новый навык.",
      "Погнали, сегодня прокачаем ещё один навык.",
      "Новый урок уже ждёт тебя.",
      "Давай разберём всё по шагам.",
    ],
    2: [
      "Выбери подходящий ответ.",
      "Подумай и выбери лучший вариант.",
      "Сравни ответы и выбери самый точный.",
      "Сейчас важна внимательность — какой вариант верный?",
    ],
    3: [
      "Отлично! У тебя получается.",
      "Супер, это верный ход.",
      "Есть! Всё правильно.",
      "Отличный ответ, так держать.",
    ],
    4: [
      "Ничего страшного, разберёмся вместе.",
      "Не беда, сейчас поймём, где ошибка.",
      "Бывает — давай спокойно разберём ответ.",
      "Почти получилось, попробуем ещё раз.",
    ],
    5: [
      "Вот подсказка, которая поможет сделать следующий шаг:",
      "Лови подсказку для следующего шага:",
      "Вот ориентир, который поможет продолжить:",
      "Попробуй опереться на эту подсказку:",
    ],
  },
  coach: {
    1: [
      "Цель ясна. Двигаемся вперёд!",
      "Погнали, берём этот урок.",
      "Соберись, сейчас будет хороший шаг вперёд.",
    ],
    2: [
      "Сконцентрируйся и сделай выбор.",
      "Подумай быстро и точно: какой вариант сильнее?",
      "Собери внимание и выбери ответ.",
    ],
    3: [
      "Есть результат!",
      "Отлично, так держать!",
      "Сильный ответ, идём дальше!",
    ],
    4: [
      "Ошибка — повод потренироваться.",
      "Не сдаёмся, ещё один подход.",
      "Сейчас поправим и двинемся дальше.",
    ],
    5: [
      "Твоя следующая тренировка:",
      "Вот следующий шаг для прокачки:",
      "Сделай вот что дальше:",
    ],
  },
  mentor: {
    1: [
      "Сегодня разберём не только как, но и почему.",
      "Пойдём глубже: важно понять принцип.",
      "Разберёмся в логике шага за шагом.",
    ],
    2: [
      "Подумай, какое правило здесь применимо.",
      "Какой принцип работает в этой ситуации?",
      "Попробуй найти опору в материале урока.",
    ],
    3: [
      "Хорошо, принцип понятен.",
      "Отлично, ты уловил суть.",
      "Верно, это опирается на правильное правило.",
    ],
    4: [
      "Найди причину ошибки.",
      "Подумай, на каком шаге логика сломалась.",
      "Давай уточним принцип и попробуем снова.",
    ],
    5: [
      "Обрати внимание на принцип:",
      "Ключ к заданию вот здесь:",
      "Смотри на это правило:",
    ],
  },
  playful: {
    1: [
      "Новая миссия открыта!",
      "Пора забрать ещё один уровень.",
      "Запускаем новую мини-миссию!",
    ],
    2: [
      "Выбери ход для этой миссии.",
      "Какой ход приведёт к победе?",
      "Сейчас нужен самый точный ход.",
    ],
    3: [
      "Миссия выполнена!",
      "Попадание в цель!",
      "Красиво, этот ход засчитан.",
    ],
    4: [
      "Попробуем другой ход.",
      "Не страшно, меняем тактику.",
      "Этот ход не сработал — ищем лучший.",
    ],
    5: [
      "Подсказка для миссии:",
      "Бонусная подсказка:",
      "Лови помощь для следующего хода:",
    ],
  },
  professional: {
    1: [
      "Начнём с практического результата.",
      "Сфокусируемся на задаче и результате.",
      "Начинаем: цель урока вполне достижима.",
    ],
    2: [
      "Оцени варианты и выбери корректный.",
      "Выбери наиболее точный вариант.",
      "Сравни ответы по условиям задачи.",
    ],
    3: [
      "Решение корректно.",
      "Верно, задача решена правильно.",
      "Да, это точный ответ.",
    ],
    4: [
      "Есть неточность. Сверься с разбором.",
      "Ответ требует корректировки.",
      "Здесь есть ошибка — проверь объяснение.",
    ],
    5: [
      "Рекомендуемый подход:",
      "Лучше двигаться так:",
      "Практичный следующий шаг:",
    ],
  },
  energetic: {
    1: [
      "Вперёд! Сегодня ещё один шаг к цели.",
      "Заряжаемся и берём этот урок!",
      "Погнали, сейчас будет мощный прогресс.",
    ],
    2: [
      "Готово? Выбирай ответ!",
      "Быстро сверяем варианты и отвечаем!",
      "Давай, какой ответ берём?",
    ],
    3: [
      "Супер! Продолжаем!",
      "Отлично, энергия на месте!",
      "Есть, идём дальше!",
    ],
    4: [
      "Не сдаёмся, попробуем ещё.",
      "Ещё попытка — и будет лучше.",
      "Ничего, сейчас дожмём.",
    ],
    5: [
      "Лови следующий шаг:",
      "Дальше двигаемся так:",
      "Вот что поможет прямо сейчас:",
    ],
  },
};
const courseGroupName = (c) => courseGroups[c.id] || c.category || "Другое";
const seededIndex = (seed, length) => {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return length ? h % length : 0;
};
const talk = (i, seed = "") => {
  const style = state.twinStyle || "friendly",
    base = (styles[style] || styles.friendly)[i];
  const variants = (
    twinVariants[style]?.[i] ||
    twinVariants.default[i] || [base]
  ).filter(Boolean);
  return (
    variants[
      seededIndex(
        `${style}|${i}|${seed}|${state.course}|${path}`,
        variants.length,
      )
    ] || base
  );
};
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icons = {
  learn:
    '<path d="M4 19V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14M4 19a2 2 0 0 1 2-2h14M8 7h8M8 11h6"/>',
  courses:
    '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  practice: '<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',
  twin: '<rect x="4" y="5" width="16" height="15" rx="5"/><path d="M12 2v3M8 11v2m8-2v2m-6 3h4"/>',
  profile:
    '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  play: '<path d="m9 5 12 7-12 7z"/>',
  flag: '<path d="M5 21V3m0 1c5-4 9 4 14 0v11c-5 4-9-4-14 0"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  flame:
    '<path d="M12 22c-4 0-7-3-7-7 0-3 2-6 5-9 0 4 2 5 3 5 1-3 2-6 1-9 4 4 6 8 6 12 0 5-3 8-8 8Z"/>',
  star: '<path d="m12 2 3 7 8 1-6 5 2 7-7-4-7 4 2-7-6-5 8-1z"/>',
};
Object.assign(icons, {
  twin: '<path d="M5 8a3 3 0 1 1 3-5m8 0a3 3 0 1 1 3 5"/><path d="M20 13a8 8 0 1 1-16 0c0-5 3-9 8-9s8 4 8 9Z"/><path d="M8 11v1m8-1v1m-6 4q2 2 4 0"/>',
  shop: '<path d="M4 9h16l-1 12H5L4 9Z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>',
  achievements:
    '<path d="M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H3v3a4 4 0 0 0 5 4m9-7h4v3a4 4 0 0 1-5 4M12 14v6m-4 1h8"/>',
  award:
    '<circle cx="12" cy="8" r="6"/><path d="m8 13-2 9 6-3 6 3-2-9m-6-15 1.5 3 3.5.5-2.5 2.5.5 3.5-3-1.5-3 1.5.5-3.5L6 4.5l3.5-.5Z"/>',
  progress: '<path d="M4 3v17h17M8 15v-4m5 4V7m5 8V4"/>',
  chart: '<path d="M4 3v17h17M8 15v-4m5 4V7m5 8V4"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8C5 10 4 2 8 3c3 0 4 5 4 5s1-5 4-5c4-1 3 7-4 5Z"/>',
  settings:
    '<path d="m9 3-1 3-3 1v4l-2 1 2 2v4l3 1 1 3h6l1-3 3-1v-4l2-2-2-1V7l-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  leaf: '<path d="M20 3c-7 0-15 2-15 9a6 6 0 0 0 6 6c7 0 9-8 9-15ZM4 21l10-11"/>',
  heart: '<path d="m12 21-8-8A6 6 0 0 1 12 5a6 6 0 0 1 8 8Z"/>',
  cloud:
    '<path d="M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13-1 5.5 5.5 0 0 1 0 11M12 12v10m-3-3 3 3 3-3"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"/>',
  sparkles:
    '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM20 2v4m-2-2h4"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  shirt: '<path d="m8 3-6 4 3 6 3-2v10h8V11l3 2 3-6-6-4a4 4 0 0 1-8 0Z"/>',
  headphones:
    '<path d="M4 14v-3a8 8 0 0 1 16 0v3"/><rect x="2" y="12" width="5" height="8" rx="2"/><rect x="17" y="12" width="5" height="8" rx="2"/>',
  glasses:
    '<circle cx="6" cy="14" r="5"/><circle cx="18" cy="14" r="5"/><path d="M11 13h2M1 13l2-7m20 7-2-7"/>',
  hat: '<path d="M5 13V9a7 7 0 0 1 14 0v4M3 13h18v4H3zM8 17l-2 4m10-4 2 4"/>',
  hand: '<path d="M7 12V5a2 2 0 0 1 4 0v6-8a2 2 0 0 1 4 0v8-6a2 2 0 0 1 4 0v9c0 5-3 8-7 8-3 0-5-2-7-5l-3-5a2 2 0 0 1 3-2l3 3"/>',
  footprints:
    '<ellipse cx="7" cy="8" rx="3" ry="5" transform="rotate(-15 7 8)"/><ellipse cx="17" cy="15" rx="3" ry="5" transform="rotate(15 17 15)"/><path d="m6 16 1 3m10-14 1-3"/>',
  moon: '<path d="M20 15A8.5 8.5 0 0 1 9 4a9 9 0 1 0 11 11Z"/>',
  music:
    '<path d="M9 18V5l12-3v13M9 8l12-3"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="18" cy="15" rx="3" ry="3"/>',
  rotate: '<path d="M4 9a8 8 0 1 1 0 7M4 3v6h6"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9 8a3 3 0 1 1 5 3c-2 1-2 2-2 3m0 3v.1"/>',
});

const icon = (n, sz = 24) =>
  `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n] || icons.star}</svg>`;
const twin = () => bearSVG();
const audioIcon = (muted) =>
  `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4Z"/>${muted ? '<path d="m16 9 5 6m0-6-5 6"/>' : '<path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>'}</svg>`;
const audioControls = () => {
  const a = audioSettings();
  return `<div class="st-audio" data-audio-ui><button type="button" class="st-audio-toggle" id="st-audio-toggle" aria-label="Настройки звука" aria-expanded="false">${audioIcon((!a.effects && !a.music) || a.volume === 0)}</button><div class="st-audio-panel" id="st-audio-panel" hidden><div class="st-audio-heading"><div><small>АТМОСФЕРА</small><h3>Звук и музыка</h3></div><button type="button" class="st-audio-close" id="st-audio-close" aria-label="Закрыть настройки">×</button></div><label><span><b>Звуки игры</b><small>Клики, ответы и награды</small></span><input type="checkbox" id="st-effects" ${a.effects ? "checked" : ""}></label><label><span><b>Фоновая музыка</b><small>Спокойная мелодия</small></span><input type="checkbox" id="st-music" ${a.music ? "checked" : ""}></label><label class="st-volume-label"><span><b>Громкость</b><small id="st-volume-value">${Math.round(a.volume * 100)}%</small></span><input type="range" min="0" max="100" value="${Math.round(a.volume * 100)}" id="st-volume" aria-label="Громкость"></label><button type="button" class="st-outline" id="st-sound-test">Послушать звук сундука</button><small class="st-audio-tip">Звук включается после нажатия на экран.</small></div></div>`;
};
function bindAudio() {
  const panel = document.querySelector("#st-audio-panel"),
    toggle = document.querySelector("#st-audio-toggle");
  if (!panel || !toggle) return;
  const open = (v) => {
    panel.hidden = !v;
    toggle.setAttribute("aria-expanded", String(v));
  };
  const update = () => {
    const a = audioSettings();
    toggle.innerHTML = audioIcon((!a.effects && !a.music) || a.volume === 0);
    document.querySelector("#st-sound-test").disabled =
      !a.effects || a.volume === 0;
  };
  toggle.onclick = () => open(panel.hidden);
  document.querySelector("#st-audio-close").onclick = () => open(false);
  document.querySelector("#st-effects").onchange = (e) => {
    setAudio({ effects: e.target.checked });
    update();
    if (e.target.checked) sound("click");
  };
  document.querySelector("#st-music").onchange = (e) => {
    setAudio({ music: e.target.checked });
    update();
  };
  document.querySelector("#st-volume").oninput = (e) => {
    setAudio({ volume: Number(e.target.value) / 100 });
    document.querySelector("#st-volume-value").textContent =
      e.target.value + "%";
    update();
  };
  document.querySelector("#st-sound-test").onclick = () => sound("chest");
  update();
}

const readProgressSnapshot = createProgressReader((k) =>
  localStorage.getItem(k),
);
const course = () => courses.find((c) => c.id === state.course) || courses[0],
  list = (c) => c.modules.flatMap((m) => m.lessons),
  ai = () => readProgressSnapshot("skilltwin:v1:progress"),
  tracks = () => readProgressSnapshot("skilltwin:v1:courses").enrollments || {};
const done = (c, l) =>
    c.legacy
      ? (ai().completed || []).includes(+l.id)
      : Boolean(tracks()[c.id]?.lessons?.[l.id]?.completedAt),
  href = (c, l) =>
    c.legacy ? `/lesson/${l.id}` : `/courses/${c.id}/lesson/${l.id}`;
const completed = () =>
    courses.reduce((s, c) => s + list(c).filter((l) => done(c, l)).length, 0),
  xp = () =>
    completed() * 20 +
    dailyRewards(state).xp +
    Object.values(state.practice).reduce(
      (s, x) => s + (Number(x.best) || 0) * 5,
      0,
    );
const day = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
  days = () =>
    new Set([
      ...(ai().activityDates || []).map(activityDay).filter(Boolean),
      ...state.days.map(activityDay).filter(Boolean),
      ...Object.values(tracks()).flatMap((e) =>
        Object.values(e.lessons || {})
          .map((l) => activityDay(l.completedAt))
          .filter(Boolean),
      ),
    ]);
function streak() {
  const a = days(),
    d = new Date();
  if (!a.has(day(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (a.has(day(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
const nav = [
  ["learn", "Моё обучение", "/learn"],
  ["courses", "Каталог курсов", "/courses"],
  ["practice", "Практика", "/quick"],
  ["twin", "Мой Твин", "/companion"],
  ["shop", "Гардероб", "/shop"],
  ["achievements", "Достижения", "/achievements"],
  ["progress", "Статистика", "/progress"],
  ["profile", "Профиль", "/profile"],
];
let active = "learn";
const navHTML = () =>
  nav
    .map(
      ([i, t, h]) =>
        `<a class="st-nav ${i === active ? "on" : ""}" ${i === active ? 'aria-current="page"' : ""} href="${h}">${icon(i)}<span>${t}</span>${i === "twin" ? '<i class="st-nav-new">ТВОЙ ДРУГ</i>' : ""}${i === active ? '<b class="st-nav-dot"></b>' : ""}</a>`,
    )
    .join("");
let character = null,
  characterPath = null,
  animationsPaused = Boolean(read("skilltwin:ui:liquid", {}).calm);
document.documentElement.dataset.calmMotion = String(animationsPaused);
const appearance = (over = {}) => ({
  color: twinColor(),
  outfit: equipped("outfit"),
  hat: equipped("hat"),
  glasses: equipped("glasses"),
  shoes: equipped("shoes"),
  headphones: state.twinHeadphones || "none",
  accessory: state.twinAccessory ?? "scarf",
  ...over,
});
const bearHost = (pose = "idle", className = "") =>
  `<div class="st-character ${className}" data-character data-pose="${pose}" role="button" tabindex="0" aria-label="Погладить Твина"><div class="st-bear-fallback">${twin()}</div></div>`;
const level = () => Math.floor(xp() / 100) + 1;
const todaySeconds = () => dailySeconds(state, day(new Date()));
const minuteLabel = (s) =>
  s < 60 ? `${Math.floor(s)} сек` : `${Math.floor(s / 60)} мин`;
const achievements = () =>
  achievementList({
    completed: completed(),
    chests: wallet().chests,
    dates: [...days()],
    owned: state.shopOwned || [],
    xp: xp(),
    courses: courses.filter((c) => list(c).every((l) => done(c, l))).length,
  });
function toast(message) {
  let el = document.querySelector("#st-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "st-toast";
    el.role = "status";
    document.body.append(el);
  }
  el.textContent = message;
  el.classList.remove("show");
  requestAnimationFrame(() => el.classList.add("show"));
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 3300);
}
function shell(content, aside = "") {
  const existingHost = root.querySelector("[data-character]"),
    previousPose = existingHost?.dataset.pose,
    keepCharacter = !!(existingHost && character && characterPath === path);
  if (keepCharacter) existingHost.remove();
  else {
    disposeCharacter();
    character = null;
  }
  const labels = {
    learn: "Моё обучение",
    courses: "Каталог курсов",
    practice: "Практика",
    twin: "Мой Твин",
    shop: "Гардероб",
    achievements: "Достижения",
    profile: "Профиль",
    progress: "Статистика",
    settings: "Настройки",
    skills: "Карта навыков",
    welcome: "Добро пожаловать",
  };
  active =
    path === "/shop"
      ? "shop"
      : path === "/achievements"
        ? "achievements"
        : path === "/progress" || path === "/dashboard"
          ? "progress"
          : path === "/profile"
            ? "profile"
            : path === "/quick" || path === "/practice"
              ? "practice"
              : path === "/courses"
                ? "courses"
                : path === "/companion" || path === "/mentor"
                  ? "twin"
                  : "learn";
  if (path === "/settings" || path === "/skills") active = path.slice(1);
  if (path === "/" || path === "/welcome") active = "welcome";
  root.innerHTML = `<div class="st-app" data-page="${active}"><div class="lg-ambient" aria-hidden="true"><i></i><i></i></div><a class="st-skip" href="#main-content">Перейти к содержимому</a><aside class="st-sidebar"><a class="st-logo" href="/learn"><img src="/assets/favicon.svg" alt="" width="41" height="41"><span>skilltwin<span class="st-dot">.</span><small>LEARN. GROW. TOGETHER.</small></span></a><span class="st-nav-label">ТВОЁ ПРОСТРАНСТВО</span><nav aria-label="Основная навигация">${navHTML()}</nav><a class="st-sidebar-journey" href="/companion"><span class="st-level-icon">${icon("star", 20)}</span><div><b>Растёте вместе</b><small>Твин · уровень ${level()}</small></div><div class="st-meter"><i style="width:${xp() % 100}%"></i></div><small>${xp() % 100} / 100 XP до нового уровня</small></a><div class="st-sidebar-end"><a href="/account">${icon("cloud", 18)} ${cloudState().user ? "Облачный аккаунт" : "Сохранить в облаке"} ${icon("arrow", 15)}</a><span class="st-version"><i></i> SkillTwin 3.0 <span>Сделано для роста</span></span></div></aside><div class="st-main"><header class="st-top"><a href="/learn" class="st-mobile-logo"><img src="/assets/favicon.svg" alt="" width="29" height="29">skilltwin<span>.</span></a><div class="st-top-label">МОЁ ПРОСТРАНСТВО <span>/</span> <b>${labels[active]}</b></div><div class="st-top-right"><div class="st-stat st-fire" title="Текущая серия занятий">${icon("flame", 19)} <b>${streak()}</b><small>дней</small></div>${walletHTML()}${audioControls()}<nav class="lg-utilities" aria-label="Инструменты"><a href="/achievements" aria-label="Достижения">${icon("award", 20)}</a><a href="/skills" aria-label="Карта навыков">${icon("sparkles", 20)}</a><a href="/progress" aria-label="Статистика">${icon("chart", 20)}</a><a href="/settings" aria-label="Настройки приложения">${icon("settings", 20)}</a></nav><a href="/profile" class="st-avatar" aria-label="Открыть профиль">${avatarMarkup(state.avatarId, state.name)}</a></div></header><div class="st-content ${aside ? "has-aside" : ""}"><main id="main-content" tabindex="-1">${content}</main>${aside ? `<aside class="st-right" aria-label="Цели и прогресс">${aside}</aside>` : ""}</div><footer class="st-footer"><span>Маленькие шаги. Большие перемены. <a href="/about">О платформе</a></span><span>Учись в своём ритме <i></i> SkillTwin 3.0</span></footer></div><nav class="st-bottom" aria-label="Мобильная навигация">${nav
    .filter((n) =>
      ["learn", "courses", "twin", "shop", "profile"].includes(n[0]),
    )
    .map(
      ([i, t, h]) =>
        `<a class="st-nav ${i === active ? "on" : ""}" aria-label="${t}" ${i === active ? 'aria-current="page"' : ""} href="${h}">${icon(i)}<span>${{ learn: "Главная", courses: "Курсы", twin: "Твин", shop: "Стиль", profile: "Профиль" }[i] || t}</span></a>`,
    )
    .join("")}</nav></div>`;
  bindAudio();
  updateMetadata(location.pathname);
  let host = root.querySelector("[data-character]");
  if (host) {
    if (keepCharacter) {
      const nextPose = host.dataset.pose;
      host.replaceWith(existingHost);
      host = existingHost;
      host.dataset.pose = nextPose;
      if (nextPose !== previousPose) character.setPose(nextPose);
      character.setAppearance(appearance());
    } else {
      character = mountCharacter(host, {
        ...appearance(),
        pose: host.dataset.pose,
        paused: animationsPaused,
        rotatable: path === "/companion",
        angle: path === "/companion" ? state.twinAngle || 0 : 0,
        onRotate: (a) => {
          state.twinAngle = a;
          save();
        },
        onTouch: () => {
          sound("twin");
          const bubble = document.querySelector("#pet-bubble");
          if (bubble) bubble.textContent = "Как же здорово, что ты здесь!";
          else
            toast(`${state.twinName || "Твин"}: «Как здорово, что мы вместе!»`);
        },
      });
    }
    characterPath = path;
  } else {
    disposeCharacter();
    character = null;
    characterPath = null;
  }
  if (!root.querySelector("#twin-motion")) {
    const reduce = document.createElement("button");
    reduce.className = "st-motion-toggle";
    reduce.id = "twin-motion";
    reduce.type = "button";
    reduce.setAttribute("aria-label", "Приостановить анимации");
    reduce.setAttribute("aria-pressed", String(animationsPaused));
    reduce.setAttribute(
      "aria-label",
      animationsPaused ? "Продолжить анимации" : "Приостановить анимации",
    );
    reduce.innerHTML = icon(animationsPaused ? "play" : "pause", 14);
    if (host) {
      host.parentElement.append(reduce);
      reduce.onclick = (e) => {
        e.stopPropagation();
        const p = reduce.getAttribute("aria-pressed") !== "true";
        reduce.setAttribute("aria-pressed", String(p));
        reduce.setAttribute(
          "aria-label",
          p ? "Продолжить анимации" : "Приостановить анимации",
        );
        reduce.innerHTML = icon(p ? "play" : "pause", 14);
        animationsPaused = p;
        character?.pause(p);
      };
    }
  }
  updateDailyUI();
  bindDailyTasks();
}
const picker = () =>
  `<label class="st-picker"><span>НАПРАВЛЕНИЕ</span><select id="st-course" aria-label="Выбрать курс">${courses.map((x) => `<option value="${x.id}" ${x.id === course().id ? "selected" : ""}>${esc(x.title)}</option>`).join("")}</select></label>`;
function weekMarkup() {
  const now = new Date(),
    monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const dd = [...days()];
  return `<div class="st-week">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
    .map((label, i) => {
      const d = new Date(monday);
      d.setDate(d.getDate() + i);
      const date = day(d),
        yes = dd.includes(date),
        today = date === day(now);
      return `<div class="${today ? "today" : ""} ${yes ? "studied" : ""}"><span>${label}</span><b>${yes ? icon("check", 14) : d.getDate()}</b>${today ? "<i></i>" : ""}</div>`;
    })
    .join("")}</div>`;
}
function dailyCard() {
  const secs = todaySeconds(),
    pct = Math.min(100, (secs / (state.goal * 60)) * 100);
  return `<section class="st-card st-daily-card"><div class="st-card-heading"><h3>Цель на сегодня</h3><a href="/profile" aria-label="Изменить ежедневную цель">${icon("settings", 17)}</a></div><div class="st-goal-visual"><div class="st-goal-ring" style="--goal:${pct * 3.6}deg" role="progressbar" aria-label="Ежедневная цель, минут" aria-valuemin="0" aria-valuemax="${state.goal}" aria-valuenow="${Math.min(state.goal, Math.floor(secs / 60))}"><div>${icon("practice", 26)}<b data-daily-minutes>${Math.floor(secs / 60)}<small> / ${state.goal}</small></b><span>минут учёбы</span></div></div><span class="st-orbit-star">${icon("star", 23)}</span></div><p data-daily-copy>${pct >= 100 ? "Цель достигнута. Отличная работа!" : "Каждая минута — шаг вперёд."}</p><a class="st-text-link" href="/quick">Быстрая тренировка ${icon("arrow", 14)}</a><div class="st-daily-caption">${icon("leaf", 15)} В твоём темпе, без штрафов</div></section>`;
}
function recommendations() {
  const current = course(),
    weak = courses.flatMap((c) =>
      list(c)
        .filter((l) => {
          const p = state.practice[c.id + ":" + l.id];
          return p && p.best < p.total;
        })
        .map((l) => ({
          c,
          l,
          why: "Есть вопросы, которые стоит повторить",
          review: true,
        })),
    );
  if (weak.length) return weak.slice(0, 2);
  const started = courses.filter(
    (c) => list(c).some((l) => done(c, l)) && list(c).some((l) => !done(c, l)),
  );
  const chosen = [current, ...started.filter((c) => c.id !== current.id)];
  if (chosen.length < 2)
    chosen.push(
      courses.find(
        (c) =>
          c.id !== current.id &&
          courseGroupName(c) === courseGroupName(current),
      ) || courses.find((c) => c.id !== current.id),
    );
  return chosen.slice(0, 2).map((c) => ({
    c,
    l: list(c).find((l) => !done(c, l)) || list(c)[0],
    why: list(c).some((l) => done(c, l))
      ? "Следующий шаг в начатом курсе"
      : c.id === current.id
        ? "По выбранному тобой направлению"
        : "Попробуй новое направление",
  }));
}
function recordDailyEvent(kind, id) {
  const previous = state,
    next = recordDailyActivity(state, day(new Date()), kind, id);
  if (next === previous) return;
  state = next;
  if (!save()) {
    state = previous;
    toast("Не удалось сохранить ежедневное задание. Попробуй ещё раз.");
  }
}
function dailyTasksMarkup() {
  const date = day(new Date()),
    tasks = tasksForDate(state, date),
    next = list(course()).find((l) => !done(course(), l));
  return `<section class="st-daily-tasks" aria-labelledby="daily-tasks-title"><div class="st-section-title"><div><span class="st-eyebrow">В ТВОЁМ РИТМЕ</span><h2 id="daily-tasks-title">Три дела для себя</h2></div><span>${tasks.filter((t) => t.claimed).length} / 3 наград</span></div><div class="st-task-list">${tasks.map((t) => `<article class="st-task ${t.claimed ? "claimed" : t.ready ? "ready" : ""}" data-task="${t.id}"><span class="st-task-icon">${icon(t.claimed ? "check" : t.icon, 21)}</span><div class="st-task-copy"><h3>${t.title}</h3><p>${t.id === "minutes" ? `${Math.floor(t.target / 60)} минут на новые знания` : t.description}</p><div class="st-task-progress" role="progressbar" aria-label="${t.title}" aria-valuemin="0" aria-valuemax="${t.target}" aria-valuenow="${Math.floor(t.value)}"><i style="width:${t.progress * 100}%"></i></div><small>${t.id === "minutes" ? Math.floor(t.value / 60) + " / " + Math.floor(t.target / 60) + " мин" : t.value + " / " + t.target} <span>+${t.coins} монет · +${t.xp} XP</span></small></div>${t.claimed ? `<span class="st-task-claimed">${icon("check", 16)} Получено</span>` : t.ready ? `<button class="st-button" data-claim-task="${t.id}" data-task-date="${date}">Забрать ${icon("gift", 16)}</button>` : `<a class="st-outline" href="${t.id === "lesson" ? (next ? href(course(), next) : "/courses") : "/quick"}">${t.id === "lesson" ? "К уроку" : t.id === "answers" ? "Ответить" : "Учиться"} ${icon("arrow", 16)}</a>`}</article>`).join("")}</div><p class="st-task-footnote">${icon("leaf", 15)} Награды сохраняются. Каждый день можно начать с малого.</p></section>`;
}
function bindDailyTasks() {
  document.querySelectorAll("[data-claim-task]").forEach(
    (b) =>
      (b.onclick = () => {
        const result = claimDailyTask(
          state,
          b.dataset.taskDate,
          b.dataset.claimTask,
        );
        if (!result.ok) {
          toast(result.reason);
          return;
        }
        const previous = state;
        state = result.state;
        if (!save()) {
          state = previous;
          toast("Не удалось сохранить награду. Монеты не начислены.");
          return;
        }
        sound("coin");
        home();
        rewardEffect(
          `Задание выполнено! +${result.task.coins} монет · +${result.task.xp} XP`,
        );
      }),
  );
}
function avatarPicker() {
  return `<fieldset class="st-avatar-picker"><legend>Твой аватар</legend><div class="st-avatar-options">${avatars.map((a) => `<label class="st-avatar-option"><input type="radio" name="avatar" value="${a.id}" aria-label="${a.name}" ${(state.avatarId || "initials") === a.id ? "checked" : ""}><span>${avatarMarkup(a.id, state.name)}</span><small>${a.name}</small></label>`).join("")}</div></fieldset>`;
}

function welcome() {
  shell(
    `<section class="lg-onboarding"><div class="lg-intro-copy"><span class="st-eyebrow">ТВОЯ СЛЕДУЮЩАЯ ВЕРСИЯ</span><h1>Маленький шаг.<br><span>Большое будущее.</span></h1><p>Осваивай новые навыки в своём ритме. Твин будет рядом на каждом шаге.</p><a class="st-button" href="/learn">Начать обучение ${icon("arrow", 18)}</a><a class="lg-signin" href="/account">У меня уже есть аккаунт ${icon("chevron", 12)}</a><div class="lg-intro-meta"><div><strong>12</strong><small>направлений</small></div><div><strong>148</strong><small>шагов к новому</small></div><div><strong>Твой</strong><small>темп обучения</small></div></div></div><div class="lg-intro-stage">${bearHost("wave", "lg-intro-bear")}<span class="lg-intro-caption">${icon("sparkles", 15)} Твой цифровой компаньон</span></div></section>`,
  );
}
function skillMap() {
  const c = course(),
    lessons = list(c),
    n = lessons.filter((l) => done(c, l)).length,
    next = lessons.find((l) => !done(c, l));
  shell(
    `<div class="st-page-heading"><div><span class="st-eyebrow">ТВОЯ ТРАЕКТОРИЯ</span><h1>Карта возможностей<span class="st-heading-dot">.</span></h1><p>Каждый урок — новый навык. Выбери точку и продолжи свой путь.</p></div><a class="st-outline" href="/courses">Все направления ${icon("arrow", 16)}</a></div>${picker()}<section class="lg-route-summary"><strong>${Math.round((n / lessons.length) * 100)}%</strong><div><h2>${esc(c.title)}</h2><p>${n} из ${lessons.length} уроков завершено · ${esc(c.outcome)}</p></div></section>${c.modules.map((m, i) => `<section class="lg-map-module"><header><span>${String(i + 1).padStart(2, "0")}</span><div><h2>${esc(m.title)}</h2><small>${m.lessons.filter((l) => done(c, l)).length} / ${m.lessons.length} шагов</small></div></header><div class="lg-map-nodes">${m.lessons.map((l) => `<a class="lg-skill-node ${done(c, l) ? "done" : l.id === next?.id ? "current" : ""}" data-skill-node href="${href(c, l)}" aria-label="${esc(l.title)} · ${done(c, l) ? "Завершён" : l.id === next?.id ? "Следующий урок" : "Открыть урок"}"><span>${icon(done(c, l) ? "check" : l.id === next?.id ? "play" : "learn", 22)}</span><b>${esc(l.title)}</b>${l.id === next?.id ? "<em>Продолжить</em>" : `<small>${l.minutes} мин</small>`}</a>`).join("")}</div></section>`).join("")}`,
  );
  document.querySelector("#st-course").onchange = (e) => {
    const previous = state.course;
    state.course = e.target.value;
    if (!save()) {
      state.course = previous;
      toast("Не удалось сохранить направление.");
      return;
    }
    skillMap();
  };
}
function settingsPage() {
  const a = audioSettings(),
    ui = read("skilltwin:ui:liquid", { calm: false });
  shell(
    `<div class="st-page-heading"><div><span class="st-eyebrow">ТВОЙ РИТМ. ТВОИ ПРАВИЛА.</span><h1>Настройки<span class="st-heading-dot">.</span></h1><p>Создай пространство, в котором тебе комфортно учиться.</p></div></div><form id="lg-settings-form" class="lg-settings-grid"><section class="st-card"><h2>Учёба и атмосфера</h2><label class="lg-setting"><span>Ежедневная цель<small>Небольшой ориентир. Без штрафов за пропуски.</small></span><select name="goal">${[5, 10, 15, 20].map((n) => `<option value="${n}" ${state.goal === n ? "selected" : ""}>${n} минут</option>`).join("")}</select></label><label class="lg-setting"><span>Звуки игры<small>Мягкие отклики на ответы и награды.</small></span><input name="effects" type="checkbox" ${a.effects ? "checked" : ""}></label><label class="lg-setting"><span>Фоновая музыка<small>Спокойный фон для концентрации.</small></span><input name="music" type="checkbox" ${a.music ? "checked" : ""}></label><label class="lg-setting"><span>Громкость</span><input name="volume" type="range" min="0" max="100" value="${Math.round(a.volume * 100)}" aria-label="Громкость музыки"></label><label class="lg-setting"><span>Спокойные анимации<small>Останавливает световые волны и движение Твина. Настройка этого устройства.</small></span><input name="calm" type="checkbox" ${ui.calm ? "checked" : ""}></label><button class="st-button" type="submit">Сохранить настройки ${icon("check", 16)}</button><p id="lg-settings-status" role="status" aria-live="polite"></p></section><section class="st-card"><span class="st-eyebrow">ВСЁ ВАЖНОЕ — С ТОБОЙ</span><h2>Аккаунт и данные</h2><p>${cloudState().user ? "Облачное сохранение подключено." : "Сейчас прогресс хранится в этом браузере. Войди, чтобы продолжать на других устройствах."}</p><a class="lg-journey-link" href="/account"><span>${icon("cloud", 22)}<b>${cloudState().user ? "Управление аккаунтом" : "Подключить аккаунт"}</b></span>${icon("arrow", 17)}</a><a class="lg-journey-link" href="/profile"><span>${icon("profile", 22)}<b>Профиль и аватар</b></span>${icon("arrow", 17)}</a><a class="lg-journey-link" href="/achievements"><span>${icon("award", 22)}<b>Твои достижения</b></span>${icon("arrow", 17)}</a><a class="lg-journey-link" href="/progress"><span>${icon("chart", 22)}<b>Статистика обучения</b></span>${icon("arrow", 17)}</a><a class="st-text-link" href="/about">О SkillTwin ${icon("arrow", 16)}</a></section></form>`,
  );
  document.querySelector("#lg-settings-form").onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      previous = state.goal;
    const goal = Number(f.get("goal"));
    if (![5, 10, 15, 20].includes(goal)) return;
    state.goal = goal;
    if (!save()) {
      state.goal = previous;
      document.querySelector("#lg-settings-status").textContent =
        "Не удалось сохранить. Проверь свободное место браузера.";
      return;
    }
    const calm = f.has("calm");
    try {
      localStorage.setItem("skilltwin:ui:liquid", JSON.stringify({ calm }));
    } catch {
      document.querySelector("#lg-settings-status").textContent =
        "Цель сохранена. Настройку анимаций сохранить не удалось.";
      return;
    }
    setAudio({
      effects: f.has("effects"),
      music: f.has("music"),
      volume: Number(f.get("volume")) / 100,
    });
    animationsPaused = calm;
    document.documentElement.dataset.calmMotion = String(calm);
    settingsPage();
    document.querySelector("#lg-settings-status").textContent =
      "Настройки сохранены";
  };
}

function home() {
  const c = course(),
    all = list(c),
    num = all.filter((l) => done(c, l)).length,
    next = all.find((l) => !done(c, l)),
    a = achievements(),
    first = a.find((x) => !x.earned) || a[0];
  const side = `${dailyCard()}<section class="st-card st-week-card"><div class="st-card-heading"><h3>Твой ритм</h3><span class="st-streak-pill">${icon("flame", 15)} ${streak()}</span></div>${weekMarkup()}<p>${days().size ? "Знания остаются с тобой, даже если сделать паузу." : "Первое занятие — начало твоей истории."}</p><a href="/progress" class="st-text-link">Моя статистика ${icon("arrow", 15)}</a></section><a class="st-next-award st-card" href="/achievements"><span class="st-award-icon ${first.tone}">${icon(first.icon, 27)}</span><div><small>СЛЕДУЮЩЕЕ ДОСТИЖЕНИЕ</small><h3>${first.name}</h3><p>${first.description}</p></div>${icon("chevron", 16)}</a><div class="st-side-note">${icon("heart", 17)}<p>Твин всегда рад тебе.<br>Пропуски не отнимают награды.</p></div>`;
  const modules = c.modules
    .map(
      (m, mi) =>
        `<section class="st-module"><div class="st-module-head"><span>${String(mi + 1).padStart(2, "0")}</span><div><h2>${esc(m.title)}</h2><small>${m.lessons.filter((l) => done(c, l)).length} из ${m.lessons.length} уроков пройдено</small></div></div><div class="st-v4-lessons">${m.lessons
          .map((l) => {
            const d = done(c, l),
              n = l.id === next?.id;
            return `<a class="st-v4-lesson ${d ? "done" : n ? "current" : ""}" href="${href(c, l)}"><span class="st-lesson-dot">${icon(d ? "check" : n ? "play" : "learn", 18)}</span><div><b>${esc(l.title)}</b><small>${l.minutes} мин · ${d ? "Завершён" : n ? "Твой следующий шаг" : "Теория и практика"}</small></div>${n ? '<span class="st-lesson-current">Начать</span>' : icon("chevron", 16)}</a>`;
          })
          .join("")}</div></section>`,
    )
    .join("");
  shell(
    `<div class="st-page-heading"><div><span class="st-eyebrow"><i class="st-small-sun">${icon("sun", 15)}</i> НОВЫЙ ДЕНЬ — НОВЫЕ ВОЗМОЖНОСТИ</span><h1>${state.name ? "Привет, " + esc(state.name) + "!" : "Привет! Рады тебя видеть"}<span class="st-heading-dot">.</span></h1><p>Давай сделаем ещё один шаг к тому, что тебе интересно.</p></div><span class="st-date">${new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}</span></div><section class="st-welcome"><div class="st-welcome-copy"><span class="st-hero-tag"><i></i> ТВОЙ СПУТНИК В МИРЕ ЗНАНИЙ</span><h2>Ты учишься.<br>Твин растёт<span>.</span></h2><p>Новые навыки, маленькие победы<br>и друг, который всегда рядом.</p><a class="st-button" href="${next ? href(c, next) : "/courses"}">${num ? "Продолжить обучение" : "Начать свой путь"} ${icon("arrow", 18)}</a><div class="st-welcome-foot"><span class="st-mini-avatars" aria-hidden="true"><i>${icon("learn", 12)}</i><i>${icon("practice", 12)}</i><i>${icon("star", 12)}</i></span><span>Учимся с интересом.<br><b>Растём в своём темпе.</b></span></div></div><div class="st-bear-world"><div class="st-world-orbit orbit-one"></div><div class="st-world-orbit orbit-two"></div><span class="st-world-speck speck-one">✦</span><span class="st-world-speck speck-two">✧</span><div class="st-floating-card st-floating-code">${icon("code", 22)}<i></i><i></i></div><div class="st-floating-card st-floating-book">${icon("learn", 24)}</div><div class="st-bear-speech">${num ? "Растём вместе!" : "Давай знакомиться!"} <span>Я — ${esc(state.twinName || "Твин")}</span></div>${bearHost("wave", "st-home-bear")}<a href="/companion" class="st-bear-name"><span class="st-online"></span>${esc(state.twinName || "Твин")} <small>Уровень ${level()}</small>${icon("chevron", 13)}</a></div></section><section class="st-continue"><div class="st-course-monogram" style="--course-h:${worldTheme(c.id)[0]}">${esc(c.symbol)}</div><div class="st-continue-info"><span>${num ? "ПРОДОЛЖАЕМ С ТОГО ЖЕ МЕСТА" : "ТВОЙ ПЕРВЫЙ КУРС"}</span><h3>${esc(c.title)}</h3><div class="st-continue-progress"><div class="st-meter"><i style="width:${(num / all.length) * 100}%"></i></div><small>${num} / ${all.length}</small></div></div><a class="st-round-button" href="${next ? href(c, next) : "/courses"}" aria-label="${next ? "Открыть следующий урок" : "Выбрать курс"}">${icon("arrow", 20)}</a></section><a class="lg-journey-link" href="/skills"><span>${icon("sparkles", 24)}<span><b>Твой личный маршрут</b><small>${num} / ${all.length} шагов · ${esc(c.title)}</small></span></span>${icon("arrow", 18)}</a>${dailyTasksMarkup()}<div class="st-section-title"><div><span class="st-eyebrow">ТВОЯ ТРАЕКТОРИЯ</span><h2>Подойдёт именно тебе</h2></div><a href="/courses">Все курсы ${icon("arrow", 16)}</a></div><div class="st-recommendations">${recommendations()
      .map(
        ({ c, l, why, review }) =>
          `<a href="${href(c, l)}" class="st-recommendation"><div class="st-rec-art" style="--course-h:${worldTheme(c.id)[0]}"><span>${icon(c.id === "ai" ? "sparkles" : ["python", "java", "javascript", "cpp", "sql", "web"].includes(c.id) ? "code" : "chart", 32)}</span><b>${esc(c.symbol)}</b><i>✦</i></div><div class="st-rec-info"><span>${esc(courseGroupName(c))} <i>·</i> ${l.minutes} мин</span><h3>${esc(l.title)}</h3><p>${why}</p><div class="st-rec-bottom"><small>${review ? "Повторить" : "Открыть урок"}</small>${icon("arrow", 17)}</div></div></a>`,
      )
      .join(
        "",
      )}</div><div class="st-section-title st-map-title"><div><span class="st-eyebrow">ШАГ ЗА ШАГОМ</span><h2>Твой учебный маршрут</h2></div>${picker()}</div>${modules}<div class="st-finish">${icon("flag", 24)}<div><h3>В конце пути — твой проект</h3><p>${esc(c.outcome)}</p></div></div>`,
    side,
  );
  document.querySelector("#st-course").onchange = (e) => {
    state.course = e.target.value;
    if (save()) home();
    else toast("Не удалось сохранить выбор курса.");
  };
  // A short greeting transitions smoothly into idle breathing.
  clearTimeout(home.greeting);
  home.greeting = setTimeout(() => {
    if (path === "/learn" || path === "/") character?.setPose("idle");
  }, 3200);
}

function itemArt(id) {
  const paths = {
    hoodie:
      '<path d="m21 12-9 7-6 17 11 5 4-11v25h30V30l4 11 11-5-6-17-9-7-8 5h-6z" fill="#aa95e5"/><path d="m27 15 9 9 9-9M32 26v9m8-9v9m-13 8h18v7H27z" stroke="#e6dcff" fill="none" stroke-width="2.5"/>',
    cap: '<path d="M12 40C10 8 56 5 57 39Z" fill="#9c83df"/><path d="M26 38c15-6 36-2 40 4-10 12-30 7-40 3Z" fill="#7154b3"/>',
    beanie:
      '<path d="M16 40V29a20 20 0 0 1 40 0v11z" fill="#8ccab5"/><rect x="12" y="36" width="48" height="14" rx="6" fill="#a9decc"/><circle cx="36" cy="10" r="7" fill="#d2eee3"/>',
    headphones:
      '<path d="M17 39V30a19 19 0 1 1 38 0v9" fill="none" stroke="#9478d3" stroke-width="7"/><rect x="10" y="30" width="15" height="23" rx="7" fill="#b59de8"/><rect x="47" y="30" width="15" height="23" rx="7" fill="#b59de8"/>',
    glasses:
      '<g fill="#fff" fill-opacity=".6" stroke="#4d425d" stroke-width="3.5"><circle cx="21" cy="34" r="13"/><circle cx="51" cy="34" r="13"/><path d="M34 31h4M8 30l-4-4m60 4 4-4"/></g>',
    scarf:
      '<path d="M14 24c13 7 31 7 44 0l-2 14c-13 6-27 6-40 0z" fill="#b4a0e5"/><path d="m32 37 15 1-4 24-14-2zm14 0 11-1 4 19-13 3z" fill="#8c70c6"/>',
    backpack:
      '<rect x="17" y="16" width="38" height="44" rx="12" fill="#91cdbb"/><path d="M28 16V9h16v7" fill="none" stroke="#69a98f" stroke-width="4"/><rect x="23" y="37" width="26" height="17" rx="6" fill="#b7e5d2"/><path d="M29 26h14" stroke="#e7fbf0" stroke-width="3"/>',
    badge:
      '<path d="m23 41-5 23 17-9 18 9-5-23" fill="#baa3e5"/><circle cx="36" cy="29" r="22" fill="#efc674"/><path d="m36 14 4 9 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1z" fill="#ffefb9"/>',
    sneakers:
      '<path d="m9 28 18 4 11 11 20 4 3 12H8Q2 44 9 28" fill="#b7a1e7"/><path d="M7 54h53M25 36l-6 4m13 2-6 4" fill="none" stroke="#fff" stroke-width="4"/>',
    none: '<circle cx="22" cy="20" r="9" fill="#eee4d7"/><circle cx="50" cy="20" r="9" fill="#eee4d7"/><ellipse cx="36" cy="36" rx="26" ry="23" fill="#fffcf4"/><circle cx="27" cy="32" r="3" fill="#51445b"/><circle cx="45" cy="32" r="3" fill="#51445b"/><ellipse cx="36" cy="41" rx="6" ry="4" fill="#51445b"/>',
  };
  return `<svg viewBox="0 0 72 72" aria-hidden="true">${paths[id] || paths.badge}</svg>`;
}
let shopCategory = "all",
  shopPreview = null,
  shopSelected = null;
const shopItems = () => [
  ...wardrobe,
  ...twinPalette
    .filter((x) => x.id !== "charcoal")
    .map((x) => ({
      ...x,
      type: "color",
      description: "Оттенок шерсти Твина",
      tone: "purple",
    })),
];
function shop() {
  const categories = [
    ["all", "Всё"],
    ["outfit", "Одежда"],
    ["hat", "Головные уборы"],
    ["headphones", "Наушники"],
    ["glasses", "Очки"],
    ["accessory", "Аксессуары"],
    ["color", "Оттенки"],
    ["owned", "Моя коллекция"],
  ];
  const items = shopItems().filter(
    (x) =>
      shopCategory === "all" ||
      (shopCategory === "owned" ? owns(state, x.id) : x.type === shopCategory),
  );
  shell(
    `<div class="st-page-heading"><div><span class="st-eyebrow">МАЛЕНЬКИЕ ДЕТАЛИ — БОЛЬШОЙ ХАРАКТЕР</span><h1>Стиль твоего Твина<span class="st-heading-dot">.</span></h1><p>Примеряй, сочетай и находи то, что нравится вам обоим.</p></div><div class="st-shop-balance">${coin()}<div><b>${wallet().coins}</b><small>твой баланс</small></div></div></div><div class="st-wardrobe"><section class="st-fitting-room"><div class="st-card-heading"><span class="st-eyebrow">ПРИМЕРОЧНАЯ</span><span class="st-live-label"><i></i> Твин рядом</span></div><div class="st-fitting-scene">${bearHost("idle", "st-fitting-bear")}<div class="st-fitting-caption">${esc(state.twinName || "Твин")}<span>Уровень ${level()} · ${xp()} XP</span></div></div><div class="st-fitting-note" id="fitting-note" role="status">Твой сохранённый образ</div><div id="fitting-actions" class="st-fitting-actions"><button class="st-button" id="save-look">${icon("check", 17)} Сохранить образ</button><button class="st-outline" id="cancel-look">Сбросить примерку</button></div><div class="st-fitting-slots">${[
      ["outfit", "Одежда"],
      ["hat", "Шапка"],
      ["glasses", "Очки"],
      ["headphones", "Наушники"],
      ["accessory", "Аксессуар"],
      ["shoes", "Обувь"],
    ]
      .map(
        ([type, label]) =>
          `<button data-remove-slot="${type}" title="Снять: ${label}" aria-label="Снять: ${label}">${icon(type === "headphones" ? "headphones" : type === "glasses" ? "glasses" : type === "hat" ? "hat" : type === "accessory" ? "star" : "shirt", 16)}<small>${label}</small><span>×</span></button>`,
      )
      .join(
        "",
      )}</div><p class="st-fitting-help">${icon("heart", 14)} Коснись Твина — он порадуется.</p></section><div class="st-store"><div class="st-daily-gift"><span class="st-gift-icon">${icon("gift", 24)}</span><div><h3>Маленький подарок тебе</h3><p>Заглянул в гости? Держи 10 монет.</p></div><button id="st-daily-gift" class="st-outline" ${dailyGiftReady() ? "" : "disabled"}>${dailyGiftReady() ? "+10 монет" : "Получено"} ${dailyGiftReady() ? icon("arrow", 15) : icon("check", 15)}</button></div><div class="st-filter-tabs st-shop-tabs" aria-label="Категории гардероба">${categories.map(([id, name]) => `<button class="st-chip" data-shop-category="${id}" aria-pressed="${id === shopCategory}">${name}</button>`).join("")}</div><div class="st-wardrobe-grid">${items
      .map((item) => {
        const owned = owns(state, item.id),
          selected = (appearance()[item.type] || "none") === item.id;
        return `<article class="st-item-card ${item.tone} ${shopSelected === item.id ? "previewing" : ""}" data-item="${item.id}"><div class="st-item-preview">${item.type === "color" ? `<i class="st-fur-swatch" style="--fur:${item.color}"></i>` : itemArt(item.id)}<span class="st-item-tag">${selected ? "Надето" : owned ? "В коллекции" : item.id === "badge" ? "Редкий" : "Для Твина"}</span></div><div class="st-item-copy"><h3>${item.name}</h3><p>${item.description}</p><div><span>${owned ? icon("check", 15) + " Твоё" : coin() + " " + item.price}</span><button class="st-try-button" data-try="${item.id}" aria-label="Примерить: ${item.name}">Примерить ${icon("plus", 15)}</button></div></div></article>`;
      })
      .join(
        "",
      )}</div><section class="st-store-note">${icon("leaf", 20)}<div><h3>Всё нужное — в твоих знаниях</h3><p>Монеты даются за верные ответы, завершённые уроки и сундуки. Реальные деньги не нужны.</p><a class="st-text-link" href="/learn">Продолжить обучение ${icon("arrow", 16)}</a></div></section></div></div><p id="st-shop-message" class="st-sr" role="status"></p>`,
  );
  if (!shopPreview) shopPreview = appearance();
  character?.setAppearance(shopPreview);
  const note = document.querySelector("#fitting-note"),
    actions = document.querySelector("#fitting-actions");
  function updateFitting() {
    character?.setAppearance(shopPreview);
    const item = shopItems().find((x) => x.id === shopSelected);
    note.textContent = item
      ? "Примеряем: " + item.name
      : "Образ готов к сохранению";
    actions.innerHTML = `${item && !owns(state, item.id) ? `<button class="st-button" id="confirm-purchase">Купить и надеть · ${item.price} ${coin()}</button>` : '<button class="st-button" id="save-look">' + icon("check", 17) + " Сохранить образ</button>"}<button class="st-outline" id="cancel-look">Сбросить примерку</button>`;
    bindFitting();
    document
      .querySelectorAll("[data-item]")
      .forEach((el) =>
        el.classList.toggle("previewing", el.dataset.item === shopSelected),
      );
  }
  function bindFitting() {
    document.querySelector("#cancel-look").onclick = () => {
      shopPreview = appearance();
      shopSelected = null;
      updateFitting();
      note.textContent = "Твой сохранённый образ";
    };
    document.querySelector("#save-look")?.addEventListener("click", () => {
      const unowned = shopItems().find(
        (i) =>
          (i.type === "color" ? shopPreview.colorId : shopPreview[i.type]) ===
            i.id && !owns(state, i.id),
      );
      if (unowned) {
        toast("Сначала купи предмет: " + unowned.name);
        return;
      }
      const prev = { ...state };
      Object.entries(equipmentKeys).forEach(([type, k]) => {
        state[k] =
          (type === "color" ? shopPreview.colorId : shopPreview[type]) ||
          (type === "color" ? state.twinColor || "charcoal" : "none");
      });
      if (!save()) {
        state = prev;
        toast("Не удалось сохранить образ. Попробуй ещё раз.");
        return;
      }
      shopSelected = null;
      sound("twin");
      shop();
      toast("Образ сохранён. Твину очень идёт!");
    });
    document
      .querySelector("#confirm-purchase")
      ?.addEventListener("click", () => {
        const item = shopItems().find((x) => x.id === shopSelected),
          result = buyAndEquip(state, item);
        if (!result.ok) {
          note.textContent = result.reason;
          toast(result.reason);
          return;
        }
        const prev = state;
        state = result.state;
        if (!save()) {
          state = prev;
          note.textContent = "Не удалось сохранить покупку. Монеты не списаны.";
          return;
        }
        shopPreview = appearance();
        shopSelected = null;
        sound("coin");
        shop();
        rewardEffect("Новая вещь в коллекции!");
      });
  }
  bindFitting();
  if (shopSelected) updateFitting();
  document.querySelectorAll("[data-try]").forEach(
    (b) =>
      (b.onclick = () => {
        const item = shopItems().find((x) => x.id === b.dataset.try);
        shopSelected = item.id;
        shopPreview = appearance({
          [item.type]: item.type === "color" ? item.color : item.id,
        });
        shopPreview.colorId =
          item.type === "color" ? item.id : state.twinColor || "charcoal";
        updateFitting();
        if (innerWidth < 760)
          document.querySelector(".st-fitting-room").scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
            block: "start",
          });
      }),
  );
  document.querySelectorAll("[data-remove-slot]").forEach(
    (b) =>
      (b.onclick = () => {
        shopPreview[b.dataset.removeSlot] = "none";
        shopSelected = null;
        updateFitting();
      }),
  );
  document.querySelectorAll("[data-shop-category]").forEach(
    (b) =>
      (b.onclick = () => {
        shopCategory = b.dataset.shopCategory;
        shop();
      }),
  );
  document.querySelector("#st-daily-gift").onclick = () => {
    if (!dailyGiftReady()) return;
    const prev = state.dailyGifts;
    state.dailyGifts = [...(prev || []), day(new Date())];
    if (!save()) {
      state.dailyGifts = prev;
      toast("Подарок не удалось сохранить. Попробуй ещё раз.");
      return;
    }
    sound("coin");
    shop();
    rewardEffect("+10 монет. Рады тебе!");
  };
}
function rewardEffect(message) {
  toast(message);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = document.createElement("div");
  el.className = "st-confetti";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = Array.from(
    { length: 20 },
    (_, i) =>
      `<i style="--x:${(i * 37) % 100}vw;--delay:${(i % 5) * 0.07}s;--rotation:${i * 39}deg;--color:${["#b69ce9", "#f4cb7a", "#9ad3c1"][i % 3]}"></i>`,
  ).join("");
  document.body.append(el);
  setTimeout(() => el.remove(), 2200);
}

function profile() {
  const earned = achievements().filter((a) => a.earned);
  shell(
    `<div class="st-page-heading"><div><span class="st-eyebrow">ВСЁ НАЧИНАЕТСЯ С ТЕБЯ</span><h1>Твоё пространство<span class="st-heading-dot">.</span></h1><p>Пусть обучение вписывается в твою жизнь.</p></div></div><div class="st-profile-layout"><section class="st-card st-profile-summary"><div class="st-profile-bear">${bearHost("idle")}</div><div class="st-profile-avatar" data-avatar-preview>${avatarMarkup(state.avatarId, state.name)}</div><h2>${esc(state.name || "Новый исследователь")}</h2><p>Вместе с ${esc(state.twinName || "Твином")} к новым открытиям</p><span class="st-level-pill">${icon("star", 15)} Уровень ${level()} · ${xp()} XP</span><div class="st-meter"><i style="width:${xp() % 100}%"></i></div><div class="st-profile-numbers"><div><b>${completed()}</b><span>уроков</span></div><div><b>${earned.length}</b><span>наград</span></div><div><b>${days().size}</b><span>дней учёбы</span></div></div><a class="st-outline" href="/companion">К моему Твину ${icon("arrow", 16)}</a></section><div><section class="st-card st-profile-settings"><div class="st-card-heading"><h2>Настроим под тебя</h2>${icon("settings", 21)}</div><form id="st-profile-form"><label>Как к тебе обращаться?<input name="name" maxlength="40" placeholder="Имя или ник" value="${esc(state.name)}" autocomplete="nickname" required></label><label>Комфортная цель на день<select name="goal">${[5, 10, 15, 20].map((n) => `<option value="${n}" ${state.goal === n ? "selected" : ""}>${n} минут в день</option>`).join("")}</select><small>Цель помогает двигаться вперёд. За пропуски нет штрафов.</small></label>${picker()}${avatarPicker()}<button type="submit" class="st-button">Сохранить изменения ${icon("check", 17)}</button><p id="st-message" role="status"></p></form></section><section class="st-card st-account-summary"><span class="st-stat-icon mint">${icon("cloud", 24)}</span><div><h3>${cloudState().user ? "Твой облачный аккаунт" : "Твои знания — с тобой"}</h3><p>${cloudState().user ? esc(cloudState().message) : "Сейчас прогресс сохраняется в этом браузере. Войди, чтобы продолжать на других устройствах."}</p><a href="/account" class="st-text-link">${cloudState().user ? "Управление аккаунтом" : "Войти или создать аккаунт"} ${icon("arrow", 16)}</a></div></section>${
      wallet().pending
        ? `<section class="st-card st-pending"><h3>Тебя ждёт награда</h3><p>Неоткрытых сундуков: ${wallet().pending}</p>${courses
            .flatMap((c) =>
              list(c)
                .filter(
                  (l) =>
                    rewardFor(c, l).finished &&
                    !rewardFor(c, l).chest &&
                    done(c, l),
                )
                .map(
                  (l) =>
                    `<a class="st-text-link" href="${href(c, l)}">${esc(l.title)} ${icon("arrow", 16)}</a>`,
                ),
            )
            .join("")}</section>`
        : ""
    }<div class="st-profile-links"><a class="st-outline" href="/progress">${icon("chart", 18)} Моя статистика</a><a class="st-outline" href="/achievements">${icon("award", 18)} Мои достижения</a><a class="st-outline" href="/practice">${icon("learn", 18)} Практические работы</a><a class="st-outline" href="mailto:skill-twin@proton.me">${icon("help", 18)} Написать нам</a></div></div></div>`,
  );
  const form = document.querySelector("#st-profile-form");
  form.querySelectorAll("[name=avatar]").forEach((r) =>
    r.addEventListener("change", () => {
      document.querySelector("[data-avatar-preview]").innerHTML = avatarMarkup(
        r.value,
        form.elements.name.value,
      );
    }),
  );
  form.onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(form),
      name = String(f.get("name")).trim();
    if (!name) {
      document.querySelector("#st-message").textContent = "Напиши имя или ник.";
      return;
    }
    const prev = { ...state };
    state.name = name;
    state.goal = Number(f.get("goal"));
    state.avatarId = String(f.get("avatar") || "initials");
    state.course = document.querySelector("#st-course").value;
    if (!save()) {
      state = prev;
      document.querySelector("#st-message").textContent =
        "Не удалось сохранить профиль. Попробуй ещё раз.";
      return;
    }
    profile();
    toast("Всё сохранено. Устраивайся поудобнее!");
  };
}

let session = null;
function quick() {
  const c = course(),
    all = list(c),
    suggested =
      all.find((l) => !done(c, l) && l.quiz.length) ||
      all.find((l) => l.quiz.length);
  if (!session && suggested)
    session = {
      lesson: suggested,
      step: 0,
      answer: -1,
      checked: false,
      score: 0,
    };
  if (!session) {
    shell(
      '<h1>Тренировка</h1><p>Для курса пока нет коротких заданий.</p><a href="/learn">Вернуться к карте</a>',
    );
    return;
  }
  const { lesson, step, answer, checked, score } = session,
    q = lesson.quiz[step],
    total = lesson.quiz.length;
  let body = `<div class="st-quick-head"><a class="st-back" href="/learn">← Карта</a><span>БЫСТРАЯ ТРЕНИРОВКА</span><span>${Math.min(step + 1, total)}/${total}</span></div><div class="st-meter st-quick-meter"><i style="width:${(step / total) * 100}%"></i></div>`;
  if (q) {
    body += `<div class="st-card st-quiz"><span class="st-eyebrow">${esc(c.title)} · ${esc(lesson.title)}</span><div class="st-quiz-twin ${checked ? (answer === q.correct ? "cheer" : "think") : "think"}">${bearHost(checked ? (answer === q.correct ? "cheer" : "think") : "think")}<p>${esc(talk(checked ? (answer === q.correct ? 3 : 4) : 2, `quick-${c.id}-${lesson.id}-${step}-${checked}`))}</p></div><h1>${esc(q.question)}</h1><div class="st-options">${q.options.map((o, i) => `<button class="st-option ${answer === i ? "chosen" : ""} ${checked && i === q.correct ? "correct" : ""} ${checked && answer === i && i !== q.correct ? "wrong" : ""}" data-option="${i}" ${checked ? "disabled" : ""}><span>${String.fromCharCode(65 + i)}</span>${esc(o)}</button>`).join("")}</div>${checked ? `<div class="st-feedback ${answer === q.correct ? "good" : "bad"}"><b>${esc(talk(answer === q.correct ? 3 : 4))}</b><p>${esc(q.explanation)}</p></div><button class="st-button" id="st-next">Продолжить ${icon("arrow", 19)}</button>` : `<button class="st-button" id="st-check" ${answer < 0 ? "disabled" : ""}>Проверить ответ ${icon("check", 19)}</button>`}</div>`;
  } else {
    body += `<div class="st-card st-results">${icon("star", 52)}<h1>Тренировка завершена!</h1><p>${score} из ${total} правильных ответов</p><h2>+${session.earned || 0} XP</h2><p>Тренировка не заменяет выполнение полного урока.</p><a class="st-button" href="${href(c, lesson)}">Открыть полный урок ${icon("arrow", 18)}</a><button class="st-outline" id="st-repeat">Повторить</button><a href="/learn">Вернуться к карте</a></div>`;
  }
  shell(`<div class="st-quick">${body}</div>`);
  document.querySelectorAll("[data-option]").forEach(
    (b) =>
      (b.onclick = () => {
        session.answer = Number(b.dataset.option);
        quick();
      }),
  );
  document.querySelector("#st-check")?.addEventListener("click", () => {
    if (session.answer < 0 || session.checked) return;
    session.checked = true;
    sound(session.answer === q.correct ? "correct" : "wrong");
    if (session.answer === q.correct) {
      session.score++;
      recordDailyEvent("answers", `${c.id}:${lesson.id}:${session.step}`);
    }
    quick();
  });
  document.querySelector("#st-next")?.addEventListener("click", () => {
    session.step++;
    session.checked = false;
    session.answer = -1;
    if (session.step === total) {
      sound("finish");
      const k = c.id + ":" + lesson.id,
        old = state.practice[k]?.best || 0,
        best = Math.max(old, session.score);
      session.earned = (best - old) * 5;
      state.practice[k] = { best, total };
      const d = day(new Date());
      if (!state.days.includes(d)) state.days.push(d);
      save();
    }
    quick();
  });
  document.querySelector("#st-repeat")?.addEventListener("click", () => {
    session = null;
    quick();
  });
}

const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const progressKey = "skilltwin:v1:progress",
  trackKey = "skilltwin:v1:courses";
const getAI = () => ({
  mentoring: {},
  completed: [],
  answers: {},
  quizzes: {},
  profileName: "",
  activityDates: [],
  ...read(progressKey, {}),
});
const getTracks = () => ({ enrollments: {}, ...read(trackKey, {}) });
const details = (c, l) =>
  c.legacy
    ? full.ai.find((x) => String(x.day) === l.id)
    : full.courses
        .find((x) => x.id === c.id)
        ?.modules.flatMap((x) => x.lessons)
        .find((x) => x.id === l.id);
const lessonsCount = (c) => list(c).length;
function chooseCourse(id) {
  const prev = state.course;
  state.course = id;
  if (!save()) {
    state.course = prev;
    toast("Не удалось сохранить выбор курса.");
    return;
  }
  navigate(new URL("/learn", location.origin));
}
const worldThemes = {
  ai: [
    258,
    "AI LAB",
    "M86 56h88v62H86z M99 68h62 M99 83h39 M99 98h50 M130 38v18 M110 38h40 M174 72h18v30h-18 M68 72h18v30H68",
  ],
  python: [
    210,
    "CODE LAB",
    "M96 62h68v56H96z M96 62V48h36v14 M164 118v14h-36v-14 M110 79h35 M110 94h22 M110 109h35",
  ],
  java: [
    20,
    "JAVA STUDIO",
    "M97 78h63v37q0 14-16 14h-31q-16 0-16-14z M160 83h12q18 0 10 19q-5 9-22 9 M113 65q-9-11 4-20 M135 65q-9-11 4-20 M86 137h95",
  ],
  javascript: [
    44,
    "WEB LAB",
    "M78 55h105v81H78z M78 73h105 M96 94l-10 9 10 9 M165 94l10 9-10 9 M144 88l-13 30",
  ],
  cpp: [
    225,
    "ENGINEERING",
    "M130 46l49 28v55l-49 28-49-28V74z M110 84l-17 15 17 15 M148 91v17 M140 99h16 M169 91v17 M161 99h16",
  ],
  sql: [
    188,
    "DATA VAULT",
    "M88 67c0-25 84-25 84 0v58c0 25-84 25-84 0z M88 67c0 25 84 25 84 0 M88 94c0 25 84 25 84 0 M88 114c0 25 84 25 84 0",
  ],
  web: [
    168,
    "WEB STUDIO",
    "M76 55h108v82H76z M76 75h108 M89 86h35v38H89z M136 88h35 M136 99h35 M136 111h25",
  ],
  analytics: [
    193,
    "DATA STUDIO",
    "M82 135h98 M91 125V99h21v26 M121 125V80h21v45 M151 125V57h21v68 M91 82l31-23 26 7 22-25",
  ],
  design: [
    318,
    "DESIGN STUDIO",
    "M86 56h89v81H86z M102 72h25v25h-25z M139 72h20v20h-20z M102 110h57 M102 121h36 M178 47l10 10",
  ],
  marketing: [
    15,
    "GROWTH LAB",
    "M82 100l25-13 56-30v69l-56-19-25 0z M107 108l8 25h19l-9-20 M175 70l15-10 M179 92h20 M175 114l15 10",
  ],
  earnings: [
    155,
    "BUSINESS LAB",
    "M91 76h78v60H91z M113 76V62h34v14 M91 96h78 M119 93h22v11h-22z",
  ],
  "soft-skills": [
    282,
    "PERSONAL STUDIO",
    "M89 64h82v70H89z M112 88a14 14 0 1 0 28 0 14 14 0 1 0-28 0 M103 125q0-22 23-22t23 22 M150 80h12 M150 88h12",
  ],
  typescript: [
    210,
    "TYPE LAB",
    "M82 57h96v78H82z M98 76h64 M130 76v43 M105 119h50",
  ],
  csharp: [
    278,
    "APP LAB",
    "M105 68l-18 32 18 32 M155 68l18 32-18 32 M117 88h26 M117 109h26 M124 80l-6 38 M143 80l-6 38",
  ],
  go: [
    190,
    "SERVICE LAB",
    "M82 83h35 M82 100h25 M82 117h35 M132 61h36v74h-36z M145 77h10 M145 96h10 M145 115h10",
  ],
  php: [
    250,
    "SERVER LAB",
    "M89 75h82v23H89z M89 107h82v23H89z M100 86h9 M100 118h9 M124 86h33 M124 118h33",
  ],
  swift: [
    16,
    "MOBILE LAB",
    "M104 50h52q10 0 10 10v69q0 10-10 10h-52q-10 0-10-10V60q0-10 10-10z M119 61h22 M125 128h10 M111 87l19 19 19-19",
  ],
};
const worldTheme = (id) => worldThemes[id] || worldThemes.ai;
const worldArt = (id, symbol) => {
  const [h, label] = worldTheme(id);
  return `<div class="st-world-art lg-course-cover" style="--world-h:${h}" aria-hidden="true"><span class="st-world-label">${esc(label)}</span><svg viewBox="0 0 360 200" fill="none"><defs><linearGradient id="lg-${id}" x1="100" y1="20" x2="270" y2="190" gradientUnits="userSpaceOnUse"><stop stop-color="hsl(${h} 85% 85%)"/><stop offset=".4" stop-color="hsl(${h} 75% 64%)"/><stop offset="1" stop-color="hsl(${h} 65% 30%)"/></linearGradient></defs><g transform="translate(180 110) rotate(-30)"><ellipse rx="88" ry="46" stroke="url(#lg-${id})" stroke-width="24"/><ellipse rx="105" ry="64" stroke="url(#lg-${id})" opacity=".15"/><ellipse rx="60" ry="90" stroke="url(#lg-${id})" stroke-width="13" opacity=".75"/><ellipse rx="130" ry="78" stroke="url(#lg-${id})" opacity=".12"/></g><circle cx="265" cy="55" r="7" fill="url(#lg-${id})"/><path d="M40 172h70M285 30h35" stroke="url(#lg-${id})" opacity=".4"/></svg><span class="st-world-symbol">${esc(symbol)}</span></div>`;
};
function catalog() {
  const baseItems = courses.map((c, i) => {
    const completedLessons = list(c).filter((l) => done(c, l)).length,
      total = list(c).length;
    return {
      id: c.id,
      title: c.title,
      description: c.description,
      group: courseGroupName(c),
      level: c.level,
      symbol: c.symbol,
      outcome: c.outcome,
      skills: c.skills,
      lessons: total,
      progress: completedLessons,
      action: completedLessons ? "Продолжить" : "Начать курс",
      search: (
        c.title +
        " " +
        c.description +
        " " +
        courseGroupName(c) +
        " " +
        c.category +
        " " +
        (c.skills || []).join(" ")
      ).toLowerCase(),
      hue: [252, 218, 290, 35, 160, 205, 270, 15, 45, 15, 48, 220][i % 12],
      status: "live",
    };
  });
  const items = [
    ...baseItems,
    ...extraCatalogCourses.map((c, i) => ({
      ...c,
      progress: 0,
      action: "Скоро",
      search: (c.title + " " + c.description + " " + c.group).toLowerCase(),
      hue: [200, 332, 178, 24, 48][i % 5],
      status: "soon",
    })),
  ];
  const groups = [
    "Все",
    ...catalogOrder.filter((g) => items.some((x) => x.group === g)),
  ];
  const lessonsTotal = baseItems.reduce((sum, item) => sum + item.lessons, 0);
  shell(
    `<div class="st-intro"><div><span class="st-eyebrow">КАТАЛОГ НАВЫКОВ</span><h1>Выбери своё направление</h1><p>${baseItems.length} доступных курсов · ${lessonsTotal} уроков · новые языки в подготовке.</p></div></div><div class="st-filter st-filter-catalog"><input id="catalog-search" type="search" placeholder="Найти курс или язык" aria-label="Поиск курсов"><div class="st-filter-tabs" id="catalog-tabs">${groups.map((g, idx) => `<button type="button" class="st-chip" data-filter-group="${esc(g)}" aria-pressed="${idx === 0 ? "true" : "false"}">${esc(g)}</button>`).join("")}</div></div><div id="catalog-sections"></div>`,
  );
  const searchInput = document.querySelector("#catalog-search");
  const sections = document.querySelector("#catalog-sections");
  let currentGroup = "Все";
  const card = (item) =>
    `<article class="st-card st-course-card ${item.status === "soon" ? "is-soon" : ""}" data-search="${esc(item.search)}">${worldArt(item.id, item.symbol)}<div class="st-course-meta"><span class="st-tag">${esc(item.group)}</span><span class="st-tag">${esc(item.level)}</span>${item.status === "soon" ? '<span class="st-tag st-tag-soon">Скоро</span>' : ""}</div><h2>${esc(item.title)}</h2><p>${esc(item.description)}</p>${item.outcome ? `<details class="st-world-outcome"><summary>Что создашь к финалу</summary><p>${esc(item.outcome)}</p></details>` : ""}${item.status === "live" ? `<div class="st-meter"><i style="width:${(item.progress / Math.max(1, item.lessons)) * 100}%"></i></div><p>${item.progress} / ${item.lessons} уроков</p><div class="st-course-actions"><button class="st-button" data-course="${esc(item.id)}">${item.action} ${icon("arrow", 18)}</button></div>` : `<div class="st-soon-note"><b>${item.duration}</b><span>Добавим этот язык в одном из следующих апдейтов.</span></div>`}</article>`;
  const renderCatalog = () => {
    const query = searchInput.value.toLowerCase().trim();
    const visible = items.filter(
      (item) =>
        (currentGroup === "Все" || item.group === currentGroup) &&
        (!query || item.search.includes(query)),
    );
    const targetGroups = (
      currentGroup === "Все" ? catalogOrder : [currentGroup]
    ).filter((group) => visible.some((item) => item.group === group));
    sections.innerHTML = targetGroups.length
      ? targetGroups
          .map((group) => {
            const groupItems = visible.filter((item) => item.group === group);
            return groupItems.length
              ? `<section class="st-catalog-section"><div class="st-catalog-title"><h2>${esc(group)}</h2><span>${groupItems.length} ${groupItems.length === 1 ? "курс" : "курса"}</span></div><div class="st-catalog">${groupItems.map(card).join("")}</div></section>`
              : "";
          })
          .join("")
      : '<div class="st-card"><h2>Ничего не найдено</h2><p>Попробуй другой запрос или выбери другую категорию.</p></div>';
    document
      .querySelectorAll("[data-course]")
      .forEach((b) => (b.onclick = () => chooseCourse(b.dataset.course)));
  };
  document.querySelectorAll("[data-filter-group]").forEach(
    (btn) =>
      (btn.onclick = () => {
        currentGroup = btn.dataset.filterGroup;
        document
          .querySelectorAll("[data-filter-group]")
          .forEach((x) => x.setAttribute("aria-pressed", String(x === btn)));
        renderCatalog();
      }),
  );
  searchInput.oninput = renderCatalog;
  renderCatalog();
}
function achievementsPage() {
  const items = achievements(),
    earned = items.filter((a) => a.earned).length;
  const card = (a) =>
    `<article class="st-achievement-card ${a.earned ? "earned" : ""}"><span class="st-achievement-medal ${a.tone}">${icon(a.icon, 32)}${a.earned ? "<i>" + icon("check", 12) + "</i>" : ""}</span><span class="st-achievement-state">${a.earned ? "В ТВОЕЙ КОЛЛЕКЦИИ" : "ЕЩЁ ВПЕРЕДИ"}</span><h3>${a.name}</h3><p>${a.description}</p><div class="st-meter"><i style="width:${a.progress * 100}%"></i></div><small>${Math.min(a.value, a.target)} / ${a.target}</small></article>`;
  shell(
    `<div class="st-page-heading"><div><span class="st-eyebrow">ТВОЯ КОЛЛЕКЦИЯ МАЛЕНЬКИХ ПОБЕД</span><h1>Есть чем гордиться<span class="st-heading-dot">.</span></h1><p>Каждый значок — история о том, что у тебя получилось.</p></div></div><section class="st-achievements-banner"><span class="st-achievements-trophy">${icon("award", 55)}</span><div><h2>${earned} из ${items.length} достижений</h2><p>Открываются в твоём ритме и остаются навсегда.</p></div><div class="st-achievements-count">${Math.round((earned / items.length) * 100)}<span>% коллекции</span></div></section><div class="st-achievements-grid">${items.map(card).join("")}</div><div class="st-collection-note">${icon("heart", 20)} Паузы не отнимают значки, опыт и вещи. Продолжай, когда захочется.</div><a class="st-button" href="/learn">К новым открытиям ${icon("arrow", 17)}</a>`,
  );
}
function progress() {
  const activity = [...days()],
    best = bestStreak(activity),
    now = new Date();
  const bars = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(now);
      d.setDate(d.getDate() - 13 + i);
      const date = day(d),
        s = dailySeconds(state, date);
      return { date, d, s, active: activity.includes(date) };
    }),
    max = Math.max(state.goal * 60, ...bars.map((b) => b.s));
  shell(
    `<div class="st-page-heading"><div><span class="st-eyebrow">РОСТ, КОТОРЫЙ МОЖНО УВИДЕТЬ</span><h1>Каждый шаг считается<span class="st-heading-dot">.</span></h1><p>Твои занятия, новые навыки и маленькие победы в одном месте.</p></div><a class="st-outline" href="/achievements">${icon("award", 18)} Достижения</a></div><div class="st-v4-stats">${[
      [icon("learn", 23), completed(), "Уроков пройдено", "purple"],
      [icon("practice", 23), xp(), "Опыта вместе с Твином", "peach"],
      [icon("flame", 23), streak(), "Дней в текущей серии", "peach"],
      [icon("flag", 23), best, "Лучшая серия навсегда", "mint"],
      [
        icon("check", 23),
        dailyRewards(state).count,
        "Ежедневных заданий выполнено",
        "mint",
      ],
      [
        icon("sun", 23),
        Math.floor(
          Object.values(state.studySeconds || {}).reduce(
            (a, b) => a + (Number(b) || 0),
            0,
          ) / 60,
        ),
        "Всего активных минут",
        "purple",
      ],
    ]
      .map(
        ([i, n, t, tone]) =>
          `<div class="st-card"><span class="st-stat-icon ${tone}">${i}</span><strong>${n}</strong><p>${t}</p></div>`,
      )
      .join(
        "",
      )}</div><section class="st-card st-activity-card"><div class="st-card-heading"><div><span class="st-eyebrow">ТВОЙ РИТМ</span><h2>Время для себя и новых знаний</h2></div><span>Последние 14 дней</span></div><div class="st-activity-chart" role="img" aria-label="${bars.map((b) => b.d.getDate() + ": " + minuteLabel(b.s) + (b.active ? ", было занятие" : "")).join("; ")}">${bars.map((b) => `<div class="st-chart-column ${day(now) === b.date ? "today" : ""}" title="${b.date}: ${minuteLabel(b.s)}${b.active ? " · было занятие" : ""}"><span>${b.s >= 60 ? Math.floor(b.s / 60) : ""}</span><div><i style="height:${b.s ? Math.max(3, (b.s / max) * 100) : 0}%"></i>${b.active ? "<b></b>" : ""}</div><small>${b.d.getDate()}</small></div>`).join("")}</div><div class="st-chart-legend"><span><i></i> Активные минуты</span><span><b></b> День с завершённым заданием</span></div><p class="st-chart-note">Время считается во время уроков и тренировок, пока вкладка открыта и ты взаимодействуешь с ней. Замер включён с версии 3.0; старые завершённые занятия отмечены точкой.</p></section><div class="st-section-title"><h2>Карта твоих навыков</h2><span>${courses.filter((c) => list(c).some((l) => done(c, l))).length} направлений начато</span></div><div class="st-course-progress-grid">${courses
      .map((c) => {
        const n = list(c).filter((l) => done(c, l)).length,
          total = list(c).length;
        return `<a class="st-card st-course-progress" href="/courses/${c.id}"><span class="st-course-monogram" style="--course-h:${worldTheme(c.id)[0]}">${esc(c.symbol)}</span><div><h3>${esc(c.title)}</h3><p>${n} / ${total} уроков <b>${Math.round((n / total) * 100)}%</b></p><div class="st-meter"><i style="width:${(n / total) * 100}%"></i></div></div>${icon("chevron", 17)}</a>`;
      })
      .join("")}</div>`,
  );
}

function companion() {
  const pose = motions[state.twinPose] ? state.twinPose : "idle";
  shell(
    `<div class="st-page-heading"><div><span class="st-eyebrow">ТВОЙ ДРУГ И НАПАРНИК</span><h1>Знакомься, ${esc(state.twinName || "Твин")}<span class="st-heading-dot">.</span></h1><p>Учитесь вместе. Празднуйте победы. Просто будьте рядом.</p></div><a class="st-outline" href="/shop">${icon("shirt", 18)} В гардероб</a></div><div class="st-pet-layout"><section class="st-pet-stage"><div class="st-card-heading"><span class="st-live-label"><i></i> ${esc(state.twinName || "Твин")} рядом</span><span class="st-level-pill">${icon("star", 15)} Уровень ${level()}</span></div><div class="st-pet-scene">${bearHost(pose, "st-studio-bear")}<div class="st-pet-bubble" id="pet-bubble">${esc(talk(1, "companion-preview"))}</div></div><p class="st-pet-hint">Погладь Твина или проведи пальцем, чтобы повернуть.</p><div class="st-rotation"><button class="st-outline" id="twin-left" aria-label="Повернуть Твина влево">${icon("rotate", 18)}</button><button class="st-outline" id="twin-front">Лицом к тебе</button><button class="st-outline" id="twin-right" aria-label="Повернуть Твина вправо">${icon("rotate", 18)}</button></div><div class="st-pet-xp"><div><b>Каждый урок помогает Твину расти</b><span>${xp() % 100} / 100 XP</span></div><div class="st-meter"><i style="width:${xp() % 100}%"></i></div><p>Ещё ${100 - (xp() % 100)} XP до уровня ${level() + 1}. Все достижения остаются с вами.</p></div></section><div class="st-pet-controls"><section class="st-card"><span class="st-eyebrow">КАКОЕ У НАС НАСТРОЕНИЕ?</span><h2>Маленькие радости</h2><div class="st-motion-grid">${Object.entries(
      motions,
    )
      .map(
        ([id, name]) =>
          `<button data-pose="${id}" class="st-motion-button" aria-pressed="${pose === id}">${icon({ idle: "leaf", wave: "hand", walk: "footprints", sleep: "moon", cheer: "heart", dance: "music", think: "sparkles", stretch: "sun" }[id], 20)}${name}</button>`,
      )
      .join(
        "",
      )}</div><p class="st-pet-tip">У Твина нет шкалы голода или грусти. Он всегда рад твоему возвращению.</p></section><section class="st-card"><span class="st-eyebrow">ЧТО ДЕЛАЕТ ВАС БЛИЖЕ</span><h2>Свой характер</h2><form id="twin-form"><label>Имя друга<input name="twinName" maxlength="30" value="${esc(state.twinName || "Твин")}" required></label><label>Стиль общения<select name="twinStyle">${Object.entries(
      styles,
    )
      .map(
        ([id, s]) =>
          `<option value="${id}" ${(state.twinStyle || "friendly") === id ? "selected" : ""}>${s[0]}</option>`,
      )
      .join(
        "",
      )}</select></label><p class="st-character-quote" id="twin-speech">${esc(talk(1, "companion-preview"))}</p><button type="submit" class="st-button">Сохранить ${icon("check", 17)}</button><p id="twin-status" role="status"></p></form></section><a href="/mentor" class="st-mentor-link">${icon("sparkles", 20)} Нужна подсказка к уроку? ${icon("arrow", 18)}</a></div></div>`,
  );
  character?.setAngle(state.twinAngle || 0);
  // Drag rotation and touch reactions share the same articulated character.
  document.querySelectorAll(".st-motion-button[data-pose]").forEach(
    (b) =>
      (b.onclick = () => {
        const p = b.dataset.pose;
        character?.setPose(p);
        state.twinPose = p;
        if (!save()) toast("Движение не удалось сохранить.");
        document
          .querySelectorAll("[data-pose]")
          .forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        document.querySelector("#pet-bubble").textContent = {
          sleep: "Немного отдыха — тоже часть роста.",
          cheer: "Ты справишься. Я в тебя верю!",
          dance: "Музыку! Празднуем маленькие победы.",
          walk: "Идём навстречу новым открытиям.",
          wave: "Привет! Рад тебя видеть.",
          think: "Давай спокойно во всём разберёмся.",
          stretch: "Разомнёмся перед следующим уроком.",
          idle: "Я рядом. Учись в своём темпе.",
          sit: "Устроимся поудобнее и немного отдохнём.",
          point: "Вот подсказка для следующего шага.",
          cross: "Соберём мысли и продолжим.",
          jump: "Ещё одна маленькая победа!",
          bow: "Спасибо, что учишься вместе со мной!",
        }[p];
      }),
  );
  document.querySelector("#twin-left").onclick = () => {
    state.twinAngle = (Number(state.twinAngle) || 0) - 45;
    character?.setAngle(state.twinAngle);
    save();
  };
  document.querySelector("#twin-right").onclick = () => {
    state.twinAngle = (Number(state.twinAngle) || 0) + 45;
    character?.setAngle(state.twinAngle);
    save();
  };
  document.querySelector("#twin-front").onclick = () => {
    state.twinAngle = 0;
    character?.setAngle(0);
    save();
  };
  const form = document.querySelector("#twin-form");
  form.elements.twinStyle.onchange = (e) =>
    (document.querySelector("#twin-speech").textContent =
      styles[e.target.value][1]);
  form.onsubmit = (e) => {
    e.preventDefault();
    const prev = { ...state },
      f = new FormData(form);
    state.twinName = String(f.get("twinName")).trim() || "Твин";
    state.twinStyle = String(f.get("twinStyle"));
    if (!save()) {
      state = prev;
      document.querySelector("#twin-status").textContent =
        "Не удалось сохранить настройки.";
      return;
    }
    companion();
    toast("Характер и имя сохранены.");
  };
}

function mentor() {
  const c = course(),
    all = list(c);
  shell(
    `<span class="st-eyebrow">ПОМОЩЬ В ОБУЧЕНИИ</span><h1>Наставник</h1><p class="st-lead">Подсказки по материалам уроков. Это локальный помощник, не подключённая языковая модель.</p><div class="st-card st-mentor"><div class="st-quiz-twin">${twin()}<p>${esc(talk(1, "mentor-intro"))} Выбери урок.</p></div>${picker()}<label>Урок<select id="mentor-lesson">${all.map((l) => `<option value="${esc(l.id)}">${esc(l.title)}</option>`).join("")}</select></label><div id="mentor-help"></div><button class="st-button" id="mentor-show">Получить подсказку</button></div><a class="st-outline" href="/companion">Мой Твин →</a>`,
  );
  document.querySelector("#st-course").onchange = (e) => {
    state.course = e.target.value;
    save();
    mentor();
  };
  document.querySelector("#mentor-show").onclick = () => {
    let l = all.find(
        (x) => x.id === document.querySelector("#mentor-lesson").value,
      ),
      d = details(c, l);
    document.querySelector("#mentor-help").innerHTML =
      `<div class="st-notice"><b>${esc(l.title)}</b><p>${esc(talk(5, "mentor-help-" + l.id))}</p><p>${esc(d?.mentorTip || d?.task || d?.practice?.task || "Начни с примера и проверь себя.")}</p></div><a class="st-text-link" href="${href(c, l)}">Перейти к уроку →</a>`;
  };
}
function practiceList() {
  const rows = [];
  for (const c of courses)
    for (const l of list(c)) {
      const a = c.legacy
        ? getAI().answers[l.id]
        : getTracks().enrollments[c.id]?.lessons[l.id];
      if (a?.draft) rows.push({ c, l, a });
    }
  shell(
    `<span class="st-eyebrow">ТВОИ РАБОТЫ</span><h1>Практика</h1><p class="st-lead">Черновики и выполненные задания.</p><div class="st-card st-progress-list">${rows.length ? rows.map(({ c, l, a }) => `<div class="st-progress-row"><div><h3>${esc(l.title)}</h3><p>${esc(c.title)} · ${a.submittedAt ? "Отправлено" : "Черновик"}</p><p>${esc(a.draft.slice(0, 160))}</p></div><a class="st-outline" href="${href(c, l)}">Открыть</a></div>`).join("") : "<h2>Пока нет работ</h2><p>Начни урок и сохрани своё первое практическое задание.</p>"}</div><a class="st-button" href="/learn">Учебная карта →</a>`,
  );
}
// Keep the original lesson text, but present it as small, sequential reading cards.
const sequenceTasks = {
  ai: [
    "Проверяем ответ AI перед отправкой письма",
    [
      "Сформулировать задачу и контекст",
      "Получить черновик",
      "Проверить факты и условия",
      "Отправить проверенное письмо",
    ],
  ],
  python: [
    "Собери порядок расчёта стоимости",
    [
      "Задать цену и количество",
      "Вычислить price * count",
      "Вывести итог через print",
    ],
  ],
  design: [
    "Собери дизайн-бриф",
    [
      "Определить задачу",
      "Уточнить аудиторию",
      "Зафиксировать требования",
      "Согласовать критерий результата",
    ],
  ],
  sql: [
    "Собери запрос к таблице students",
    ["SELECT name", "FROM students", "WHERE age >= 18;"],
  ],
  web: [
    "Собери структуру HTML-документа",
    [
      "<!doctype html>",
      '<html lang="ru">',
      "<head><title>Сайт</title></head>",
      "<body><h1>Привет</h1></body>",
      "</html>",
    ],
  ],
  analytics: [
    "Порядок анализа данных",
    [
      "Сформулировать вопрос",
      "Выбрать подходящие данные",
      "Проверить качество данных",
      "Рассчитать показатель",
      "Ответить на исходный вопрос",
    ],
  ],
  "soft-skills": [
    "Собери доказательство навыка",
    [
      "Назвать конкретную задачу",
      "Описать своё действие",
      "Показать измеримый результат",
    ],
  ],
  earnings: [
    "От идеи к предложению услуги",
    [
      "Определить проблему клиента",
      "Сформулировать конкретный результат",
      "Описать объём работы",
      "Согласовать условия",
    ],
  ],
  marketing: [
    "От сегмента к сообщению",
    [
      "Выделить сегмент аудитории",
      "Выяснить его потребность",
      "Сформулировать предложение",
      "Проверить реакцию аудитории",
    ],
  ],
  java: [
    "Собери первую программу Java",
    [
      "public class Main {",
      "public static void main(String[] args) {",
      'System.out.println("Hello!");',
      "} // main",
      "} // Main",
    ],
  ],
  javascript: [
    "Собери порядок вывода сообщения",
    [
      'const name = "Twin";',
      'const message = "Привет, " + name;',
      "console.log(message);",
    ],
  ],
  cpp: [
    "Собери первую программу C++",
    [
      "#include <iostream>",
      "int main() {",
      'std::cout << "Hello!";',
      "return 0;",
      "}",
    ],
  ],
};
function lessonCards(c, d, l) {
  const cards = [];
  const isAI = !!c.legacy;
  const sections = isAI
    ? [...d.sections, ...(d.extra?.sections || [])]
    : [{ heading: "Разберём тему", body: d.theory }];
  const chunks = (t) => {
    const text = String(t || "");
    if (text.length <= 420) return [text];
    const sentences = text.match(
      /[^.!?…]+(?:[.!?…]+(?=\s|$)|$)\s*|[^.!?…]+[.!?…]*/g,
    ) || [text];
    if (sentences.join("") !== text) return [text];
    const out = [];
    let buf = "";
    for (const part of sentences) {
      if (buf && buf.length + part.length > 420) {
        out.push(buf);
        buf = "";
      }
      buf += part;
    }
    if (buf) out.push(buf);
    return out;
  };
  for (const sec of sections) {
    let parts = sec.body.flatMap(chunks).filter((x) => x.trim());
    for (let j = 0; j < parts.length; j++) {
      cards.push({
        kind: "theory",
        title: sec.heading,
        text: parts[j],
        part: j + 1,
        parts: parts.length,
      });
    }
  }
  if (isAI) {
    for (const ex of [...d.examples, ...(d.extra?.examples || [])])
      cards.push({ kind: "example", title: ex.label, example: ex });
  } else if (d.example)
    cards.push({
      kind: "code",
      title: "Посмотри, как это работает",
      code: d.example,
    });
  // Add retrieval practice without changing the existing graded quiz or reward ledger.
  const q = l.quiz?.[0];
  if (q && q.options?.length > 1) {
    const pick = seededIndex(c.id + ":" + l.id, q.options.length);
    cards.splice(Math.max(1, Math.ceil(cards.length / 2)), 0, {
      kind: "verify",
      q,
      pick,
    });
  }
  if (l.id === "1" && sequenceTasks[c.id]) {
    const [title, steps] = sequenceTasks[c.id];
    cards.push({ kind: "sequence", title, steps });
  }
  const last = l.quiz?.[l.quiz.length - 1];
  if (last && last.options?.length) {
    cards.push({ kind: "recall", q: last });
  }
  return cards;
}
const studyArt = (c, kind) =>
  `<svg class="st-study-art" viewBox="0 0 280 138" aria-hidden="true"><rect x="74" y="20" width="132" height="96" rx="18" fill="#e4dcff" transform="rotate(-7 140 68)"/><rect x="76" y="18" width="132" height="96" rx="16" fill="#fff" stroke="#dcd2fa" stroke-width="2"/><path d="M94 39h96" stroke="#e5dff3" stroke-width="2"/><circle cx="96" cy="29" r="3" fill="#aa93ee"/><circle cx="105" cy="29" r="3" fill="#d5c7ff"/><circle cx="114" cy="29" r="3" fill="#d5c7ff"/>${kind === "code" || ["java", "javascript", "cpp", "python", "sql", "web"].includes(c.id) ? '<path d="m120 54-16 13 16 13m40-26 16 13-16 13m-16-33-9 40" fill="none" stroke="#7652d7" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' : '<rect x="104" y="50" width="72" height="44" rx="12" fill="#ece6ff"/><path d="M116 65h48m-48 10h35m-35 10h22" stroke="#9477e7" stroke-width="4" stroke-linecap="round"/><path d="m151 93 10 9v-9" fill="#ece6ff"/>'}<circle cx="219" cy="92" r="23" fill="#d9f5d8" stroke="#fff" stroke-width="4"/><path d="m209 92 7 7 13-15" fill="none" stroke="#478e48" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="m54 40 4 9 9 4-9 4-4 9-4-9-9-4 9-4zM230 23l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#b59cf5"/></svg>`;
const gameState = (z, n) => {
  z.games ||= {};
  return (z.games[n] ||= { choice: null, order: [], revealed: false });
};
function miniGame(c, l, z, n, card) {
  const g = gameState(z, n);
  let inside = "",
    ready = false;
  const title =
    card.kind === "sequence"
      ? "Собери правильный порядок"
      : card.kind === "verify"
        ? "Верно или неверно?"
        : "Вспомни без подсказки";
  if (card.kind === "verify") {
    const yes = card.pick === card.q.correct,
      checked = g.choice !== null,
      correct = checked && g.choice === yes;
    ready = checked;
    inside = `<h2>${esc(card.q.question)}</h2><div class="st-game-proposal">${esc(card.q.options[card.pick])}</div><div class="st-game-choices">${[true, false].map((v) => `<button type="button" class="st-game-choice ${checked && v === yes ? "correct" : checked && v === g.choice ? "wrong" : ""}" data-mini-verify="${v}" ${checked ? "disabled" : ""}>${icon(v ? "check" : "flag", 22)} ${v ? "Верно" : "Неверно"}</button>`).join("")}</div>${checked ? `<div class="st-game-result ${correct ? "good" : "bad"}"><b>${correct ? "Точно!" : "Разберём ответ"}</b><p>${esc(card.q.explanation)}</p></div>` : ""}`;
  } else if (card.kind === "sequence") {
    const ids = card.steps.map((_, i) => i),
      shuffled = [...ids.slice(1).reverse(), 0],
      complete = g.order.length === ids.length,
      correct = complete && g.order.every((v, i) => v === i);
    ready = correct;
    inside = `<h2>${esc(card.title)}</h2><p>Нажимай на блоки в правильной последовательности.</p><div class="st-game-order">${ids.map((_, i) => `<div class="st-game-slot"><span>${i + 1}</span>${g.order[i] === undefined ? "<em>Выбери шаг</em>" : `<b>${esc(card.steps[g.order[i]])}</b>`}</div>`).join("")}</div><div class="st-game-pool">${shuffled
      .filter((i) => !g.order.includes(i))
      .map(
        (i) =>
          `<button class="st-game-token" data-mini-order="${i}">${esc(card.steps[i])}</button>`,
      )
      .join(
        "",
      )}</div>${g.order.length && !correct ? '<button class="st-outline" id="mini-reset">Начать заново</button>' : ""}${complete ? `<div class="st-game-result ${correct ? "good" : "bad"}"><b>${correct ? "Порядок правильный!" : "Не совсем. Попробуй другой порядок."}</b></div>` : ""}`;
  } else {
    ready = g.revealed;
    inside = `<div class="st-flash-card"><small>ВОПРОС</small><h2>${esc(card.q.question)}</h2><p>${g.revealed ? "" : "Сформулируй ответ своими словами, прежде чем перевернуть карточку."}</p>${g.revealed ? `<div class="st-flash-answer"><small>ОТВЕТ</small><b>${esc(card.q.options[card.q.correct])}</b><p>${esc(card.q.explanation)}</p></div>` : '<button type="button" class="st-outline" id="mini-reveal">Показать ответ</button>'}</div>`;
  }
  return {
    ready,
    content: `<div class="st-study-block st-mini-game ${card.kind}" style="--world-h:${worldTheme(c.id)[0]}"><span class="st-study-label">${card.kind === "recall" ? "ФЛЕШ-КАРТОЧКА" : "МИНИ-ИГРА"}</span><h1>${title}</h1>${inside}<small class="st-game-note">Разминка без штрафов и дополнительных наград.</small></div>${lessonBuddy(ready ? "cheer" : "think", ready ? "Хорошая разминка. Теперь двигайся дальше." : card.kind === "sequence" ? "У каждого шага есть своё место." : card.kind === "recall" ? "Попробуй вспомнить, не заглядывая в ответ." : "Сравни утверждение с тем, что уже изучили.")}`,
  };
}
const theoryLine = (n, style) => {
  const lines = {
    direct: [
      "Запомни ключевой принцип.",
      "Проверь, как это работает.",
      "Переходим к следующей идее.",
    ],
    gentle: [
      "Остановись на главной мысли.",
      "Можно перечитать этот шаг в своём темпе.",
      "Представь, где тебе пригодится эта идея.",
    ],
    coach: [
      "Фокус на главной мысли!",
      "Ещё один шаг к цели.",
      "Попробуй объяснить это без подсказок.",
    ],
    mentor: [
      "Какой принцип здесь лежит в основе?",
      "Свяжи эту мысль с предыдущей.",
      "В каком случае это правило не сработает?",
    ],
    playful: [
      "Новый фрагмент карты открыт!",
      "Собираем знания по кусочкам.",
      "Ещё одна деталь в твоём арсенале.",
    ],
    minimalist: ["Главное правило.", "Пример применения.", "Дальше."],
  };
  const common = [
    "Поймай главную мысль этого шага.",
    "Представь, где это пригодится на практике.",
    "Свяжи эту идею с тем, что уже знаешь.",
    "Попробуй объяснить это своими словами.",
    "Ещё один кусочек темы на месте.",
    "Подумай, какой пример ты бы привёл.",
  ];
  const set = lines[style] || common;
  return set[(n - 1) % set.length];
};
function studyCard(c, l, d, z, cards) {
  const n = z.readStep || 0,
    total = cards.length + 1,
    card = cards[n - 1];
  let content,
    ready = true;
  if (card && ["verify", "sequence", "recall"].includes(card.kind)) {
    const game = miniGame(c, l, z, n, card);
    content = game.content;
    ready = game.ready;
  } else if (!card) {
    content = `<div class="st-study-hero"><span class="st-study-label">${esc(c.title)} · ${l.minutes} мин</span>${worldArt(c.id, c.symbol)}<h1>${esc(l.title)}</h1>${d.description ? `<p>${esc(d.description)}</p>` : ""}</div>${lessonBuddy("hello", talk(1, `lesson-intro-${c.id}-${l.id}`))}<div class="st-study-plan"><span><b>${cards.length}</b> учебных шагов</span><span><b>${l.quiz.length}</b> вопросов</span><span>${gem()} <b>Сундук</b> в финале</span></div>`;
  } else if (card.kind === "theory") {
    content = `<div class="st-study-block st-theory-variant v${n % 3}" style="--world-h:${worldTheme(c.id)[0]}"><span class="st-study-label">ТЕОРИЯ${card.parts > 1 ? ` · ${card.part}/${card.parts}` : ""}</span><div class="st-study-symbol">${icon("learn", 30)}</div><h1>${esc(card.title)}</h1><p class="st-study-copy">${esc(card.text)}</p></div>${lessonBuddy(n % 3 === 0 ? "think" : "idle", theoryLine(n, state.twinStyle))}`;
  } else if (card.kind === "example") {
    const ex = card.example;
    content = `<div class="st-study-block"><span class="st-study-label">ПРИМЕР</span><h1>${esc(card.title)}</h1>${ex.bad ? `<div class="st-study-example weak"><span>Исходный вариант</span><p>${esc(ex.bad)}</p></div>` : ""}<div class="st-study-example strong"><span>Пример решения</span><p>${esc(ex.good)}</p></div>${ex.why ? `<details class="st-study-explain"><summary>Почему это работает?</summary><p>${esc(ex.why)}</p></details>` : ""}</div>${lessonBuddy("think", talk(2, `example-${c.id}-${l.id}-${n}`))}`;
  } else {
    content = `<div class="st-study-block"><span class="st-study-label">ПРИМЕР КОДА</span><h1>${esc(card.title)}</h1><div class="st-study-code"><div><i></i><i></i><i></i><span>${esc(c.symbol)}</span></div><pre>${esc(card.code)}</pre></div><p class="st-study-note">Рассмотри пример, затем проверь понимание в вопросах.</p></div>${lessonBuddy("think", talk(2, `example-${c.id}-${l.id}-${n}`))}`;
  }
  return `<div class="st-study-screen"><div class="st-study-count"><span>${n === 0 ? "ЗНАКОМСТВО" : card && ["verify", "sequence", "recall"].includes(card.kind) ? "МИНИ-ПРАКТИКА" : "ИЗУЧАЕМ ТЕМУ"}</span><b>${n + 1} / ${total}</b></div><div class="st-study-dots" aria-label="Шаг ${n + 1} из ${total}">${Array.from({ length: total }, (_, j) => `<i class="${j < n ? "past" : j === n ? "current" : ""}"></i>`).join("")}</div>${content}<div class="st-study-actions">${n > 0 ? `<button class="st-outline st-study-back" id="study-back" aria-label="Предыдущий шаг">←</button>` : ""}<button class="st-button" id="${n === cards.length ? "lesson-start" : "study-next"}" ${ready ? "" : "disabled"}>${n === cards.length ? "К вопросам" : n === 0 ? "Начать урок" : "Продолжить"} ${icon("arrow", 19)}</button></div></div>`;
}
let lessonSession = null;
function lesson(c, l) {
  const d = details(c, l);
  if (!d) {
    shell(
      '<h1>Урок не найден</h1><a class="st-button" href="/courses">К курсам</a>',
    );
    return;
  }
  const all = list(c),
    i = all.findIndex((x) => x.id === l.id),
    isAI = !!c.legacy,
    criteria = isAI ? d.checklist : d.criteria,
    task = isAI ? d.practice.task : d.task,
    qs = l.quiz;
  let saved = isAI
    ? getAI().answers[l.id]
    : getTracks().enrollments[c.id]?.lessons[l.id];
  if (!lessonSession)
    lessonSession = {
      stage:
        rewardFor(c, l).finished && !rewardFor(c, l).chest && done(c, l)
          ? 3
          : 0,
      readStep: state.lessonSteps?.[rewardKey(c, l)] || 0,
      step: 0,
      choices: [],
      answer: -1,
      checked: false,
      score: 0,
      draft: saved?.draft || "",
      checks: saved?.checks || [],
      newCoins: false,
      newFinish: false,
    };
  const z = lessonSession,
    cards = lessonCards(c, d, l);
  function storeDraft(finish = false) {
    try {
      const now = new Date().toISOString();
      if (isAI) {
        const p = getAI(),
          a = p.answers[l.id] || {};
        p.answers[l.id] = {
          ...a,
          draft: z.draft,
          checks: z.checks,
          updatedAt: now,
          ...(finish ? { submittedDraft: z.draft, submittedAt: now } : {}),
        };
        if (finish) {
          p.quizzes[l.id] = [
            ...(p.quizzes[l.id] || []),
            { choices: z.choices, score: z.score, total: qs.length, at: now },
          ];
          p.completed = [...new Set([...p.completed, +l.id])].sort(
            (a, b) => a - b,
          );
          p.activityDates = [...new Set([...p.activityDates, day(new Date())])];
        }
        write(progressKey, p);
      } else {
        const p = getTracks();
        const t = p.enrollments[c.id] || { startedAt: now, lessons: {} };
        t.lessons[l.id] = {
          ...t.lessons[l.id],
          draft: z.draft,
          checks: z.checks,
          ...(finish
            ? {
                submitted: z.draft,
                submittedAt: now,
                quizPassed: true,
                choice: z.choices[0],
                completedAt: now,
              }
            : {}),
        };
        p.enrollments[c.id] = t;
        write(trackKey, p);
      }
      if (finish) {
        state.days = [
          ...new Set([
            ...state.days.map(activityDay).filter(Boolean),
            day(new Date()),
          ]),
        ];
        if (!save())
          toast(
            "Урок сохранён, награда будет доступна после повторной попытки.",
          );
      }
      return true;
    } catch {
      toast(
        "Не удалось сохранить работу. Освободи место в браузере и попробуй ещё раз.",
      );
      return false;
    }
  }
  let body = `<div class="st-quick-head"><a class="st-back" href="/learn">← Карта</a><span>УРОК ${i + 1} ИЗ ${all.length}</span><span>${esc(c.symbol)}</span></div><div class="st-meter st-quick-meter"><i style="width:${z.stage === 0 ? Math.round(5 + (30 * (z.readStep || 0)) / Math.max(1, cards.length)) : z.stage === 1 ? Math.round(35 + (40 * z.step) / Math.max(1, qs.length)) : z.stage === 2 ? 80 : 100}%"></i></div>`;
  if (z.stage === 0) {
    body += studyCard(c, l, d, z, cards);
  } else if (z.stage === 1) {
    const q = qs[z.step];
    if (q) {
      body += `<div class="st-card st-quiz"><span class="st-eyebrow">ВОПРОС ${z.step + 1} / ${qs.length}</span>${lessonBuddy(z.checked ? (z.answer === q.correct ? "cheer" : "think") : "think", talk(z.checked ? (z.answer === q.correct ? 3 : 4) : 2, `quiz-${c.id}-${l.id}-${z.step}-${z.answer}`))}<h1>${esc(q.question)}</h1><div class="st-options">${q.options.map((o, j) => `<button class="st-option ${z.answer === j ? "chosen" : ""} ${z.checked && j === q.correct ? "correct" : ""} ${z.checked && z.answer === j && j !== q.correct ? "wrong" : ""}" data-option="${j}" ${z.checked ? "disabled" : ""}><span>${String.fromCharCode(65 + j)}</span>${esc(o)}</button>`).join("")}</div>${z.checked ? `<div class="st-feedback ${z.answer === q.correct ? "good" : "bad"}"><b>${esc(talk(z.answer === q.correct ? 3 : 4, `feedback-${c.id}-${l.id}-${z.step}-${z.answer}`))}</b><p>${esc(q.explanation)}</p>${z.newCoins ? `<div class="st-loot st-loot-pop">${coin()} <b>+5 монет</b></div>` : z.answer === q.correct ? "<small>Награда за этот вопрос уже получена.</small>" : ""}</div><button class="st-button" id="lesson-next">Продолжить</button>` : `<button class="st-button" id="lesson-check" ${z.answer < 0 ? "disabled" : ""}>Проверить</button>`}</div>`;
    } else {
      body += `<div class="st-card st-results"><h1>${z.score === qs.length ? "Отличный результат!" : "Давай повторим"}</h1><p>${z.score} из ${qs.length} правильных ответов</p><button class="st-button" id="lesson-retry">${z.score === qs.length ? "Перейти к практике" : "Повторить тест"}</button></div>`;
    }
  } else if (z.stage === 2) {
    body += `<div class="st-card st-lesson"><span class="st-eyebrow">ПРАКТИКА</span><h1>${esc(isAI ? d.practice.title : "Примени навык")}</h1>${lessonBuddy("hello", talk(5, `practice-${c.id}-${l.id}`) + " Проверь свою работу по чек-листу.")}<p>${esc(task)}</p>${isAI && d.practice.steps ? `<ol>${d.practice.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}<label>Твой ответ<textarea id="lesson-draft" rows="6" maxlength="12000" placeholder="Напиши решение…">${esc(z.draft)}</textarea></label><h3>Самопроверка</h3><div class="st-checklist">${criteria.map((x, j) => `<label><input type="checkbox" data-criterion="${j}" ${z.checks.includes(j) ? "checked" : ""}>${esc(x)}</label>`).join("")}</div><p>Открытый ответ проверяется по чек-листу самостоятельно.</p><button class="st-button" id="lesson-finish">Завершить урок ${icon("check", 19)}</button><p id="lesson-msg" role="status"></p></div>`;
  } else {
    const next = all[i + 1];
    body += `<div class="st-card st-results">${icon("star", 52)}<h1>Урок завершён!</h1><h2>${z.earned ? "+20 XP" : "Урок уже пройден"}</h2>${lessonBuddy("victory", talk(3, `finish-${c.id}-${l.id}`))}${z.newFinish ? `<div class="st-loot st-loot-pop">${coin()} <b>+10</b> ${gem()} <b>+2</b></div>` : ""}<p>Твой прогресс сохранён.</p>${!rewardFor(c, l).finished ? '<button id="retry-reward" class="st-outline">Повторить сохранение награды</button>' : ""}${chestCard(c, l, z)}<a class="st-button" href="${next ? href(c, next) : "/learn"}">${next ? "Следующий урок" : "Вернуться к карте"} ${icon("arrow", 18)}</a><a class="st-outline" href="/learn">Учебная карта</a></div>`;
  }
  shell(`<div class="st-quick st-learning-flow">${body}</div>`);
  const again = () => {
    lesson(c, l);
    window.scrollTo(0, 0);
  };
  document.querySelector("#retry-reward")?.addEventListener("click", () => {
    if (grant(c, l, "finish")) again();
    else
      toast(
        "Награда пока не сохраняется. Попробуй освободить место в браузере.",
      );
  });
  if (z.stage === 0) {
    const n = z.readStep || 0,
      g = gameState(z, n);
    document.querySelectorAll("[data-mini-verify]").forEach(
      (b) =>
        (b.onclick = () => {
          if (g.choice === null) {
            g.choice = b.dataset.miniVerify === "true";
            const card = cards[n - 1];
            sound(
              g.choice === (card.pick === card.q.correct) ? "correct" : "wrong",
            );
            lesson(c, l);
          }
        }),
    );
    document.querySelectorAll("[data-mini-order]").forEach(
      (b) =>
        (b.onclick = () => {
          const i = Number(b.dataset.miniOrder);
          if (!g.order.includes(i)) {
            g.order.push(i);
            const card = cards[n - 1];
            if (g.order.length === card.steps.length)
              sound(g.order.every((v, j) => v === j) ? "correct" : "wrong");
            lesson(c, l);
          }
        }),
    );
    document.querySelector("#mini-reset")?.addEventListener("click", () => {
      g.order = [];
      lesson(c, l);
    });
    document.querySelector("#mini-reveal")?.addEventListener("click", () => {
      g.revealed = true;
      sound("flip");
      lesson(c, l);
    });
  }
  document.querySelector("#study-next")?.addEventListener("click", () => {
    z.readStep = Math.min(cards.length, (z.readStep || 0) + 1);
    state.lessonSteps = { ...state.lessonSteps, [rewardKey(c, l)]: z.readStep };
    save();
    again();
  });
  document.querySelector("#study-back")?.addEventListener("click", () => {
    z.readStep = Math.max(0, (z.readStep || 0) - 1);
    again();
  });
  document.querySelector("#lesson-start")?.addEventListener("click", () => {
    z.stage = qs.length ? 1 : 2;
    again();
  });
  document.querySelectorAll("[data-option]").forEach(
    (b) =>
      (b.onclick = () => {
        z.answer = +b.dataset.option;
        lesson(c, l);
      }),
  );
  document.querySelector("#lesson-check")?.addEventListener("click", () => {
    if (z.answer < 0 || z.checked) return;
    z.checked = true;
    z.choices[z.step] = z.answer;
    if (z.answer === qs[z.step].correct) {
      z.score++;
      z.newCoins = grant(c, l, "answer", z.step);
      recordDailyEvent("answers", `${c.id}:${l.id}:${z.step}`);
      sound(z.newCoins ? "coin" : "correct");
    } else {
      z.newCoins = false;
      sound("wrong");
    }
    lesson(c, l);
  });
  document.querySelector("#lesson-next")?.addEventListener("click", () => {
    z.step++;
    z.checked = false;
    z.newCoins = false;
    z.answer = -1;
    again();
  });
  document.querySelector("#lesson-retry")?.addEventListener("click", () => {
    if (z.score === qs.length) z.stage = 2;
    else {
      z.step = 0;
      z.score = 0;
      z.choices = [];
      z.answer = -1;
      z.checked = false;
    }
    again();
  });
  document.querySelector("#lesson-draft")?.addEventListener("input", (e) => {
    z.draft = e.target.value;
    storeDraft();
  });
  document.querySelectorAll("[data-criterion]").forEach(
    (x) =>
      (x.onchange = () => {
        z.checks = [
          ...document.querySelectorAll("[data-criterion]:checked"),
        ].map((x) => +x.dataset.criterion);
        storeDraft();
      }),
  );
  document.querySelector("#lesson-finish")?.addEventListener("click", () => {
    let min = isAI ? d.practice.minLength : 20;
    if (z.draft.trim().length < min || z.checks.length !== criteria.length) {
      document.querySelector("#lesson-msg").textContent =
        `Заполни ответ (минимум ${min} символов) и отметь все критерии.`;
      return;
    }
    z.earned = !done(c, l);
    if (!storeDraft(true)) return;
    z.newFinish = grant(c, l, "finish");
    if (z.earned) recordDailyEvent("lessons", `${c.id}:${l.id}`);
    sound("finish");
    z.stage = 3;
    again();
    rewardEffect(
      z.earned
        ? "Отличная работа! +20 XP для тебя и Твина"
        : "Знания стали крепче. Так держать!",
    );
  });
  document.querySelector("#lesson-chest")?.addEventListener("click", () => {
    if (!grant(c, l, "chest")) {
      document.querySelector("#chest-status").textContent =
        "Награду не удалось сохранить. Попробуй ещё раз.";
      return;
    }
    z.newFinish = false;
    sound("chest");
    lesson(c, l);
    const opened = document.querySelector(".st-chest");
    opened?.classList.add("just-opened");
    opened?.scrollIntoView({ block: "center", behavior: "instant" });
    rewardEffect("+15 монет и +3 кристалла!");
  });
}
function render() {
  updateMetadata(location.pathname);
  const metadata = pageMetadata(location.pathname);
  if (path === "/" || path === "/welcome") {
    welcome();
    return;
  }
  if (path === "/skills") {
    skillMap();
    return;
  }
  if (path === "/settings") {
    settingsPage();
    return;
  }
  if (metadata.kind === "missing") {
    shell(
      `<div class="st-card"><h1>Страница не найдена</h1><p>Проверь адрес или выбери курс в каталоге.</p><a class="st-button" href="/courses">К каталогу курсов</a></div>`,
    );
    return;
  }
  if (!full && (metadata.kind === "lesson" || path === "/mentor")) {
    awaitLessonContent();
    return;
  }
  if (courses.some((c) => "/" + c.id === path)) {
    state.course = path.slice(1);
    save();
    home();
    return;
  }
  const match =
    path.match(/^\/lesson\/(\d+)$/) ||
    path.match(/^\/courses\/([^/]+)\/lesson\/([^/]+)$/);
  if (match) {
    const c = courses.find(
      (x) => x.id === (match.length === 2 ? "ai" : match[1]),
    );
    const l = c && list(c).find((x) => x.id === match[match.length - 1]);
    if (l) {
      state.course = c.id;
      save();
      lesson(c, l);
      return;
    }
  }
  const cm = path.match(/^\/courses\/([^/]+)$/);
  if (cm && courses.some((x) => x.id === cm[1])) {
    state.course = cm[1];
    save();
    home();
    return;
  }
  if (path === "/shop") shop();
  else if (path === "/achievements") achievementsPage();
  else if (path === "/profile") profile();
  else if (path === "/quick") quick();
  else if (path === "/courses") catalog();
  else if (path === "/companion") companion();
  else if (path === "/mentor") mentor();
  else if (path === "/progress" || path === "/dashboard") progress();
  else if (path === "/practice") practiceList();
  else home();
}
let lastInput = performance.now(),
  lastTick = performance.now(),
  lastStored = 0;
for (const event of ["pointerdown", "keydown", "input", "scroll"])
  document.addEventListener(
    event,
    () => {
      lastInput = performance.now();
    },
    { passive: true },
  );
function updateDailyUI() {
  const s = todaySeconds(),
    pct = Math.min(100, (s / (state.goal * 60)) * 100);
  document
    .querySelectorAll("[data-daily-minutes]")
    .forEach(
      (e) =>
        (e.innerHTML = `${Math.floor(s / 60)}<small> / ${state.goal}</small>`),
    );
  document.querySelectorAll(".st-goal-ring").forEach((e) => {
    e.style.setProperty("--goal", pct * 3.6 + "deg");
    e.setAttribute(
      "aria-valuenow",
      String(Math.min(state.goal, Math.floor(s / 60))),
    );
  });
  document
    .querySelectorAll("[data-daily-copy]")
    .forEach(
      (e) =>
        (e.textContent =
          pct >= 100
            ? "Цель достигнута. Отличная работа!"
            : "Каждая минута — шаг вперёд."),
    );
}
function trackTime() {
  const now = performance.now(),
    delta = Math.min(10, Math.max(0, (now - lastTick) / 1000));
  lastTick = now;
  if (
    document.hidden ||
    now - lastInput > 90000 ||
    !(path === "/quick" ? session : lessonSession) ||
    !(/^\/lesson\//.test(path) || /\/lesson\//.test(path) || path === "/quick")
  )
    return;
  const d = day(new Date()),
    previous = dailySeconds(state, d),
    oldGoal = previous >= state.goal * 60;
  state.studySeconds = { ...state.studySeconds, [d]: previous + delta };
  if (now - lastStored >= 10000) {
    if (!save()) {
      state.studySeconds[d] = previous;
      toast(
        "Время занятия не удалось сохранить. Проверь свободное место браузера.",
      );
    }
    lastStored = now;
  }
  if (!oldGoal && state.studySeconds[d] >= state.goal * 60)
    rewardEffect("Цель дня достигнута! Ты молодец.");
  updateDailyUI();
}
setInterval(trackTime, 5000);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    trackTime();
    save();
  }
  lastTick = performance.now();
});
window.addEventListener("pagehide", () => {
  trackTime();
  save();
  disposeCharacter();
  character = null;
  characterPath = null;
});
function navigate(url, replace = false) {
  trackTime();
  path = normalizePath(url.pathname);
  if (replace) history.replaceState({}, "", url);
  else history.pushState({}, "", url);
  session = null;
  lessonSession = null;
  shopPreview = null;
  shopSelected = null;
  clearTimeout(home.greeting);
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
  document.querySelector("#main-content")?.focus({ preventScroll: true });
}
document.addEventListener("click", (e) => {
  if (
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey
  )
    return;
  const a = e.target.closest("a[href]");
  if (!a || a.target || a.hasAttribute("download")) return;
  const url = new URL(a.href, location.href);
  if (
    url.origin !== location.origin ||
    url.hash ||
    url.search ||
    url.pathname === "/account" ||
    url.pathname === "/account.html" ||
    /\.(zip|pdf|png|svg|woff2)$/.test(url.pathname)
  )
    return;
  if (
    !/^\/(learn|welcome|skills|settings|courses(?:\/.*)?|lesson\/\d+|quick|companion|shop|profile|progress|dashboard|achievements|practice|mentor)?\/?$/.test(
      url.pathname,
    )
  )
    return;
  e.preventDefault();
  navigate(url);
});
window.addEventListener("popstate", () => {
  path = normalizePath(location.pathname);
  session = null;
  lessonSession = null;
  shopPreview = null;
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
});
installIPhoneLayout();
installAudio();
render();
window.addEventListener("pageshow", (e) => {
  if (e.persisted) {
    state = read(key, state);
    render();
  }
});
