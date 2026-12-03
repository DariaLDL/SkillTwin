import { courses } from "./courses.js";

export const defaultSiteURL = "https://skilltwin-v2.pages.dev";
export const siteDescription =
  "Бесплатные курсы цифровых навыков: 12 направлений, 148 уроков, практика и тесты. Учись вместе с белым медведем Твином, сохраняй прогресс и получай игровые награды.";
export const faqs = [
  [
    "Что такое SkillTwin?",
    "SkillTwin — образовательная платформа для начинающих с виртуальным белым медведем Твином. Здесь 12 курсов и 148 уроков по ИИ, программированию, дизайну, данным и другим цифровым навыкам.",
  ],
  [
    "Нужна ли регистрация?",
    "Начать обучение можно без регистрации. Гостевой прогресс хранится в браузере. Аккаунт нужен для облачного сохранения через Supabase; перенос гостевого прогресса в пустой аккаунт выполняется отдельным действием.",
  ],
  [
    "Как устроены уроки?",
    "Уроки включают объяснения, примеры, практические задания и вопросы с разбором ошибок. Практические работы проверяются учеником по критериям; автоматическая проверка произвольного кода не выполняется.",
  ],
  [
    "Можно ли купить монеты за деньги?",
    "Магазин использует игровую валюту за учебные задания и награды. Оплаты реальными деньгами в приложении нет. Одежду можно примерить перед покупкой.",
  ],
  [
    "Что происходит при перерыве в занятиях?",
    "Заработанные опыт, монеты, вещи и достижения сохраняются. Перерыв не отнимает награды; статистика показывает текущую и лучшую серии занятий.",
  ],
  [
    "Какие ограничения у платформы?",
    "Локальный наставник даёт подсказки из материалов уроков и не является подключённой языковой моделью. Платформа не обещает трудоустройство, гарантированный доход или официальную квалификацию.",
  ],
];
const privateRoutes = new Map([
  ["/learn", "Моё обучение"],
  ["/welcome", "Добро пожаловать"],
  ["/skills", "Карта навыков"],
  ["/settings", "Настройки"],
  ["/account", "Аккаунт"],
  ["/profile", "Профиль"],
  ["/progress", "Статистика"],
  ["/dashboard", "Статистика"],
  ["/shop", "Гардероб"],
  ["/companion", "Мой Твин"],
  ["/mentor", "Наставник"],
  ["/quick", "Практика"],
  ["/practice", "Мои работы"],
  ["/achievements", "Достижения"],
  ["/diagnostic", "Моё обучение"],
  ["/course", "Моё обучение"],
]);
export function normalizePath(value) {
  const clean =
    String(value)
      .split(/[?#]/)[0]
      .replace(/\/+$/, "")
      .replace(/\.html$/, "") || "/";
  if (clean === "/index") return "/";
  if (/^\/(?:[1-9]|1[0-4])$/.test(clean)) return "/lesson/" + clean.slice(1);
  return clean;
}
export function courseLessons(c) {
  return c.modules.flatMap((m) => m.lessons);
}
export function lessonURL(c, l) {
  return c.legacy ? `/lesson/${l.id}` : `/courses/${c.id}/lesson/${l.id}`;
}
export function validateSiteURL(value = defaultSiteURL) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    throw Error(
      "SITE_URL must be an HTTPS origin without a path, query or credentials",
    );
  return url.origin;
}
export function pageMetadata(pathname, origin = defaultSiteURL) {
  const path = normalizePath(pathname),
    site = validateSiteURL(origin);
  let title = "SkillTwin — бесплатные курсы цифровых навыков",
    description = siteDescription,
    canonical = path,
    kind = "missing",
    course,
    lesson,
    index = true;
  if (path === "/" || path === "/learn") {
    kind = "home";
    canonical = "/";
  } else if (path === "/courses") {
    kind = "catalog";
    title = "Каталог 12 бесплатных курсов — SkillTwin";
  } else if (path === "/about") {
    kind = "about";
    title = "О SkillTwin: обучение, прогресс и ответы на вопросы";
  } else {
    const cm = path.match(/^\/courses\/([^/]+)$/),
      lm =
        path.match(/^\/courses\/([^/]+)\/lesson\/(\d+)$/) ||
        path.match(/^\/lesson\/(\d+)$/);
    course = courses.find(
      (c) =>
        c.id ===
        (cm?.[1] || (lm?.length === 3 ? lm[1] : lm ? "ai" : path.slice(1))),
    );
    if (lm && course) {
      lesson = courseLessons(course).find((l) => l.id === lm.at(-1));
      if (lesson) {
        kind = "lesson";
        canonical = lessonURL(course, lesson);
        title = `${lesson.title} — ${course.title} | SkillTwin`;
        description = `Урок «${lesson.title}» курса «${course.title}»: объяснения, примеры, практика и тест с разбором ошибок. ${lesson.minutes || 25} минут. Бесплатно, можно начать без регистрации.`;
      }
    } else if (course) {
      kind = "course";
      canonical = `/courses/${course.id}`;
      title = `${course.title} — бесплатный курс | SkillTwin`;
      description = `${course.description} ${courseLessons(course).length} уроков с практикой. Результат: ${course.outcome}`;
    }
  }
  if (privateRoutes.has(path) && path !== "/learn") {
    kind = "private";
    title = `${privateRoutes.get(path)} — SkillTwin`;
    index = false;
  }
  if (/^\/(?:1[5-9]|2[01])$/.test(path)) {
    kind = "private";
    title = "Моё обучение — SkillTwin";
    index = false;
  }
  if (kind === "missing") {
    title = "Страница не найдена — SkillTwin";
    description =
      "Страница не найдена. Открой каталог бесплатных курсов SkillTwin.";
    index = false;
  }
  return {
    path,
    kind,
    title,
    description,
    canonical: site + canonical,
    index,
    course,
    lesson,
  };
}
export function publicRoutes() {
  return [
    "/",
    "/courses",
    "/about",
    ...courses.flatMap((c) => [
      `/courses/${c.id}`,
      ...courseLessons(c).map((l) => lessonURL(c, l)),
    ]),
  ];
}
export function structuredData(m) {
  if (!m.index || m.kind === "missing") return null;
  const origin = new URL(m.canonical).origin;
  const provider = {
    "@type": "Organization",
    name: "SkillTwin",
    url: origin + "/",
  };
  const common = {
    "@context": "https://schema.org",
    name: m.title,
    url: m.canonical,
    description: m.description,
    inLanguage: "ru",
  };
  if (m.kind === "about")
    return {
      ...common,
      "@type": "FAQPage",
      mainEntity: faqs.map(([name, text]) => ({
        "@type": "Question",
        name,
        acceptedAnswer: { "@type": "Answer", text },
      })),
    };
  if (m.kind === "course")
    return {
      ...common,
      "@type": "Course",
      name: m.course.title,
      provider,
      isAccessibleForFree: true,
      educationalLevel: m.course.level || "Для начинающих",
      hasPart: courseLessons(m.course).map((l) => ({
        "@type": "LearningResource",
        name: l.title,
        url: origin + lessonURL(m.course, l),
        learningResourceType: "Урок",
      })),
    };
  if (m.kind === "lesson")
    return {
      ...common,
      "@type": "LearningResource",
      name: m.lesson.title,
      learningResourceType: "Урок с практикой",
      isAccessibleForFree: true,
      timeRequired: `PT${m.lesson.minutes || 25}M`,
      isPartOf: {
        "@type": "Course",
        name: m.course.title,
        url: origin + `/courses/${m.course.id}`,
        provider,
      },
    };
  if (m.kind === "catalog")
    return {
      ...common,
      "@type": "CollectionPage",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: courses.map((c, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: c.title,
          url: origin + `/courses/${c.id}`,
        })),
      },
    };
  return {
    ...common,
    "@type": "WebSite",
    name: "SkillTwin",
    publisher: provider,
  };
}
export function updateMetadata(pathname) {
  const site =
    document.querySelector('meta[name="st-site-url"]')?.content ||
    defaultSiteURL;
  const m = pageMetadata(pathname, site);
  document.title = m.title;
  const set = (selector, value, attribute = "content") =>
    document.querySelector(selector)?.setAttribute(attribute, value);
  set('meta[name="description"]', m.description);
  set(
    'meta[name="robots"]',
    m.index ? "index, follow, max-image-preview:large" : "noindex, follow",
  );
  set('link[rel="canonical"]', m.canonical, "href");
  for (const prefix of ["og", "twitter"]) {
    set(
      `meta[${prefix === "og" ? "property" : "name"}="${prefix}:title"]`,
      m.title,
    );
    set(
      `meta[${prefix === "og" ? "property" : "name"}="${prefix}:description"]`,
      m.description,
    );
  }
  set('meta[property="og:url"]', m.canonical);
  document.querySelector("#st-page-schema")?.remove();
  const data = structuredData(m);
  if (data) {
    const script = document.createElement("script");
    script.id = "st-page-schema";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(data);
    document.head.append(script);
  }
  return m;
}
