// Kept inside the existing Supabase-scoped JSON. No schema migration required.
export const taskDefinitions = [
  {
    id: "lesson",
    title: "Один новый шаг",
    description: "Заверши один новый урок",
    icon: "learn",
    coins: 10,
    xp: 10,
  },
  {
    id: "answers",
    title: "Три точных ответа",
    description: "Ответь верно на 3 разных вопроса",
    icon: "practice",
    coins: 5,
    xp: 5,
  },
  {
    id: "minutes",
    title: "Время для себя",
    description: "Достигни своей цели по минутам",
    icon: "sun",
    coins: 10,
    xp: 10,
  },
];
const goalSeconds = (state) =>
  Math.max(300, Math.min(1200, (Number(state.goal) || 10) * 60));
const ids = (value) => [
  ...new Set(
    Array.isArray(value) ? value.filter((x) => typeof x === "string") : [],
  ),
];
const record = (state, date) => {
  const old = state.dailyTasks?.[date] || {};
  return {
    ...old,
    goalSeconds:
      Number(old.goalSeconds) > 0 ? old.goalSeconds : goalSeconds(state),
    lessons: ids(old.lessons),
    answers: ids(old.answers),
    claimed: ids(old.claimed),
  };
};
export function recordDailyActivity(state, date, kind, id) {
  if (!["lessons", "answers"].includes(kind) || typeof id !== "string" || !id)
    return state;
  const current = record(state, date);
  if (current[kind].includes(id)) return state;
  return {
    ...state,
    dailyTasks: {
      ...state.dailyTasks,
      [date]: { ...current, [kind]: [...current[kind], id] },
    },
  };
}
export function tasksForDate(state, date) {
  const entry = record(state, date);
  return taskDefinitions.map((task) => {
    const target =
      task.id === "lesson" ? 1 : task.id === "answers" ? 3 : entry.goalSeconds;
    const value =
      task.id === "lesson"
        ? entry.lessons.length
        : task.id === "answers"
          ? entry.answers.length
          : Math.max(0, Number(state.studySeconds?.[date]) || 0);
    return {
      ...task,
      target,
      value: Math.min(target, value),
      ready: value >= target,
      claimed: entry.claimed.includes(task.id),
      progress: Math.min(1, value / target),
    };
  });
}
export function claimDailyTask(state, date, id) {
  const task = tasksForDate(state, date).find((t) => t.id === id);
  if (!task || !task.ready || task.claimed)
    return {
      ok: false,
      reason: task?.claimed
        ? "Награда уже получена."
        : "Сначала выполни задание.",
    };
  const entry = record(state, date);
  return {
    ok: true,
    task,
    state: {
      ...state,
      dailyTasks: {
        ...state.dailyTasks,
        [date]: { ...entry, claimed: [...entry.claimed, id] },
      },
    },
  };
}
export function dailyRewards(state) {
  return Object.values(state.dailyTasks || {}).reduce(
    (total, entry) => {
      for (const id of ids(entry.claimed)) {
        const task = taskDefinitions.find((t) => t.id === id);
        if (task) {
          total.coins += task.coins;
          total.xp += task.xp;
          total.count++;
        }
      }
      return total;
    },
    { coins: 0, xp: 0, count: 0 },
  );
}
