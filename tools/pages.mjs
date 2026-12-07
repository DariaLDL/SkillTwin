import { courses } from "../courses.js";
import { full } from "../lesson-content.js";
import {
  pageMetadata,
  publicRoutes,
  structuredData,
  courseLessons,
  lessonURL,
  faqs,
  defaultSiteURL,
  validateSiteURL,
} from "../seo.js";
export { publicRoutes, validateSiteURL, defaultSiteURL };
export const compatibilityRoutes = [
  "/index",
  "/learn",
  "/welcome",
  "/skills",
  "/settings",
  "/account",
  "/profile",
  "/shop",
  "/achievements",
  "/progress",
  "/dashboard",
  "/companion",
  "/mentor",
  "/quick",
  "/practice",
  "/diagnostic",
  "/course",
  ...courses.map((c) => "/" + c.id),
  ...Array.from({ length: 21 }, (_, i) => "/" + (i + 1)),
  ...courseLessons(courses[0]).map((l) => `/courses/ai/lesson/${l.id}`),
];
export const knownRoutes = new Set([...publicRoutes(), ...compatibilityRoutes]);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const json = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
const paragraphs = (values) =>
  (Array.isArray(values) ? values : values ? [values] : [])
    .map((s) => `<p>${esc(s)}</p>`)
    .join("");
function detail(c, l) {
  return c.legacy
    ? full.ai.find((a) => String(a.day) === l.id)
    : full.courses
        .find((a) => a.id === c.id)
        ?.modules.flatMap((m) => m.lessons)
        .find((a) => a.id === l.id);
}
function courseSummary(c) {
  return `<section><h2><a href="/courses/${c.id}">${esc(c.title)}</a></h2><p>${esc(c.description)}</p><p>${esc(c.duration)}. Результат: ${esc(c.outcome)}</p><ul>${courseLessons(
    c,
  )
    .map((l) => `<li><a href="${lessonURL(c, l)}">${esc(l.title)}</a></li>`)
    .join("")}</ul></section>`;
}
function lessonContent(c, l) {
  const d = detail(c, l);
  let html = `<nav aria-label="Хлебные крошки"><a href="/courses">Курсы</a> / <a href="/courses/${c.id}">${esc(c.title)}</a></nav><h1>${esc(l.title)}</h1>`;
  if (c.legacy) {
    html += paragraphs(d.description);
    html += d.sections
      .map(
        (s) =>
          `<section><h2>${esc(s.heading)}</h2>${paragraphs(s.body)}</section>`,
      )
      .join("");
    html += `<h2>Примеры</h2>${d.examples.map((e) => `<section><h3>${esc(e.label)}</h3><p>${esc(e.bad)}</p><p>${esc(e.good)}</p><p>${esc(e.why)}</p></section>`).join("")}`;
    html += `<h2>Практика: ${esc(d.practice.title)}</h2>${paragraphs(d.practice.task)}<ol>${(d.practice.steps || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`;
  } else {
    html +=
      paragraphs(d.theory) +
      `<h2>Пример</h2><div class="st-study-code"><pre><code>${esc(d.example)}</code></pre></div><h2>Практическое задание</h2>` +
      paragraphs(d.task);
  }
  html += `<h2>Критерии самопроверки</h2><ul>${(c.legacy ? d.checklist : d.criteria).map((s) => `<li>${esc(s)}</li>`).join("")}</ul><h2>Вопросы для проверки</h2>${l.quiz.map((q) => `<section><h3>${esc(q.question)}</h3><ul>${q.options.map((o) => `<li>${esc(o)}</li>`).join("")}</ul><details><summary>Объяснение</summary><p>${esc(q.explanation)}</p></details></section>`).join("")}`;
  return html;
}
export function semanticContent(m) {
  if (m.kind === "lesson") return lessonContent(m.course, m.lesson);
  if (m.kind === "course")
    return `<h1>${esc(m.course.title)}</h1>` + courseSummary(m.course);
  if (m.kind === "home" || m.kind === "catalog")
    return `<h1>${m.kind === "catalog" ? "Каталог курсов SkillTwin" : "SkillTwin — обучение цифровым навыкам"}</h1><p>${esc(m.description)}</p><p>Обучение бесплатно. Для облачного сохранения нужен аккаунт. Игровые монеты нельзя купить за реальные деньги.</p>${courses.map(courseSummary).join("")}`;
  return "";
}
function staticContent(m) {
  const content =
    m.kind === "about"
      ? `<h1>О SkillTwin</h1><p>${esc(m.description)}</p><p>14 курсов, 160 уроков, 179 вопросов с объяснениями. Материалы и задания доступны бесплатно, без обязательной регистрации.</p>${faqs.map(([q, a]) => `<section class="st-card"><h2>${esc(q)}</h2><p>${esc(a)}</p></section>`).join("")}<h2>Направления обучения</h2><ul>${courses.map((c) => `<li><a href="/courses/${c.id}">${esc(c.title)}</a> — ${courseLessons(c).length} уроков</li>`).join("")}</ul><p>Обновления и исходный код: <a href="https://github.com/DariaLDL/SkillTwin" rel="noopener noreferrer">GitHub SkillTwin</a>.</p>`
      : `<h1>Страница не найдена</h1><p>Проверь адрес или выбери курс в каталоге.</p>`;
  return `<div class="st-app" style="display:block"><div class="st-content"><header class="st-section-title" style="flex-wrap:wrap;gap:16px"><a class="st-logo" href="/"><img src="/assets/favicon.svg" alt="" width="41" height="41"><span>skilltwin<span class="st-dot">.</span></span></a><a class="st-outline" href="/courses">Каталог курсов</a></header><main id="main-content">${content}<a class="st-button" href="/learn">Перейти к обучению</a></main><footer class="st-footer"><span>Учись в своём ритме.</span><a href="/about">О платформе</a></footer></div></div>`;
}
export function renderPage(
  template,
  pathname,
  { origin = defaultSiteURL, assets = {} } = {},
) {
  const m = pageMetadata(pathname, origin),
    schema = structuredData(m),
    image = new URL("/assets/social-preview.png", origin).href;
  const metadata = `<title>${esc(m.title)}</title><meta name="description" content="${esc(m.description)}"><meta name="robots" content="${m.index ? "index, follow, max-image-preview:large" : "noindex, follow"}"><meta name="st-site-url" content="${esc(origin)}"><link rel="canonical" href="${esc(m.canonical)}"><meta property="og:locale" content="ru_RU"><meta property="og:type" content="website"><meta property="og:site_name" content="SkillTwin"><meta property="og:url" content="${esc(m.canonical)}"><meta property="og:title" content="${esc(m.title)}"><meta property="og:description" content="${esc(m.description)}"><meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="SkillTwin — учись вместе с Твином"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(m.title)}"><meta name="twitter:description" content="${esc(m.description)}"><meta name="twitter:image" content="${image}">${schema ? `<script id="st-page-schema" type="application/ld+json">${json(schema)}</script>` : ""}`;
  const staticPage = m.kind === "about" || m.kind === "missing";
  const boot = staticPage
    ? ""
    : `<script defer src="${esc(assets.boot || "/boot.js")}" data-cloud="${esc(assets.cloud || "/cloud.js")}" data-app="${esc(assets.app || "/skilltwin-v2.js")}" data-account="${esc(assets.account || "/account.js")}"></script>`;
  return template
    .replace("<!-- ST:HEAD -->", metadata)
    .replace(
      "<!-- ST:CSS -->",
      assets.css
        ? `<link rel="stylesheet" href="${esc(assets.css)}">`
        : '<link rel="stylesheet" href="/skilltwin-v2.css"><link rel="stylesheet" href="/skilltwin-3.css"><link rel="stylesheet" href="/liquid-glass.css"><link rel="stylesheet" href="/electric.css">',
    )
    .replace(
      "<!-- ST:BODY -->",
      staticPage
        ? staticContent(m)
        : `<div id="root"><main class="st-boot"><b>skilltwin<span>.</span></b><div class="boot-progress"></div><h1>Открываем твой мир навыков</h1><p id="boot-status" role="status">Загружаем приложение…</p><p id="boot-retry" hidden><a href="${esc(pathname)}?retry=1">Повторить попытку</a></p><small>Версия 3.0</small></main></div>`,
    )
    .replace(
      "<!-- ST:PUBLIC -->",
      !staticPage && m.index
        ? `<noscript><style>#root{display:none}</style><article class="st-content" style="overflow-wrap:anywhere"><p>Для проверки ответов, анимаций и сохранения прогресса включи JavaScript. Материалы доступны для чтения ниже.</p>${semanticContent(m)}<a href="/about">О платформе и её ограничениях</a></article></noscript>`
        : "",
    )
    .replace("<!-- ST:BOOT -->", boot);
}
export function sitemap(origin) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicRoutes()
    .map((p) => `  <url><loc>${esc(origin + p)}</loc></url>`)
    .join("\n")}\n</urlset>\n`;
}
export function llmsText(origin) {
  return `# SkillTwin\n\n> Бесплатное обучение цифровым навыкам с виртуальным белым медведем Твином. 14 курсов и 160 уроков на русском языке.\n\n## О платформе\n- [Факты, ответы на вопросы и ограничения](${origin}/about)\n- [Каталог курсов](${origin}/courses)\n\n## Курсы\n${courses.map((c) => `- [${c.title}](${origin}/courses/${c.id}): ${c.description}`).join("\n")}\n\n## Ограничения\nНачать можно без регистрации. Гостевой прогресс хранится в браузере; облачное сохранение работает через аккаунт Supabase. Игровая валюта не продаётся за деньги. Практика проверяется по критериям самим учеником. Локальный наставник не является подключённой языковой моделью. Гарантий дохода, трудоустройства или квалификации нет.\n`;
}
