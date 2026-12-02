# Готовность SkillTwin 3.0 к слиянию

Проверка: 2 декабря 2026. PR: https://github.com/DariaLDL/SkillTwin/pull/3.

## Код и GitHub

- Ветка: `release/skilltwin-3.0`; проверенный исходный код: `b60488fe6859bcf634c9e9305bc778b2e43f10d1`.
- `main` остаётся на `045ab88e4e96728ad1fa63edb90843cad367fcde`.
- GitHub сообщил `mergeable: true`, `mergeable_state: clean`: конфликтов нет.
- PR остаётся draft, автоматическое слияние выключено. Опубликованных reviews и незавершённых review threads при проверке нет; это не является одобрением владельца.
- Все 86 тестов и build/security/verify:release прошли в [GitHub Actions](https://github.com/DariaLDL/SkillTwin/actions/runs/46821053635).
- Последующие изменения этого дополнения касаются документации и отчётов; исполняемые JS/CSS не изменены.

## Подтверждённая сборка

`SITE_URL=https://skilltwin-v2.pages.dev/ npm run build` подготовил `dist/` с 255 файлами. Канонический origin `https://skilltwin-v2.pages.dev` применяется ко всем SEO/GEO-источникам. Повторный `verify:release`: 477 проверок без ошибок. Браузерный инструмент проекта повторно подготовил 12 снимков без page errors, включая WebGL-модель.

Публикуется содержимое `dist/`, а не исходный корень репозитория. Архив Cloudflare Pages содержит `index.html`, `version.json`, `_headers`, `_redirects` и `assets/` непосредственно в корне. Контрольные суммы — `artifacts/cloudflare-package.json` и `artifacts/build-manifest.sha256`.

## Блокер Cloudflare preview

В комментарии Cloudflare bot к PR deployment `b60488f` отмечен успешным. Однако GET `https://release-skilltwin-3-0.skilltwin-v2.pages.dev/version.json` вернул HTTP 200 и `text/html`: это исходный HTML-шаблон с `<!-- ST:HEAD -->`, `<!-- ST:CSS -->`, `<!-- ST:BODY -->`, `<!-- ST:BOOT -->`. Его CSP содержит `{{SUPABASE_ORIGIN}}` и `{{SUPABASE_SOCKET}}` вместо настоящего хоста. JSON версии и готовое приложение этим адресом не подтверждаются.

Нужны настройки Pages: build command `npm run build`, output directory `dist`, Node.js 24, `SITE_URL=https://skilltwin-v2.pages.dev/`. После исправления необходимо повторить deployment **preview ветки** и проверить реальный JSON версии, скрипты, CSP и основные экраны. Доступ к dashboard для внесения изменений не использовался. Источники и политика Supabase не менялись.

До исправления этого блокера сливать PR в production-ветку не рекомендуется, несмотря на зелёный CI. Изменение dashboard или production deployment не выполнено.

## Оставшиеся проверки

1. Настоящие регистрация, письма, восстановление, синхронизация двух устройств и серверная изоляция RLS/RPC на staging. По согласованному ограничению production-записей нет.
2. Физические iPhone/Android: клавиатура, safe area, касания, FPS и энергопотребление. Браузерные профили не заменяют эти измерения.
3. Проверка владельцем и явное подтверждение слияния/публикации.

Действующий стиль, формы медведя, образовательные материалы, идентификаторы прогресса и конфигурация Supabase сохранены. Порядок публикации и отката — [PUBLISHING.md](PUBLISHING.md).
