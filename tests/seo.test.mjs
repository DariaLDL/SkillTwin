import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { courses } from "../courses.js";
import { full } from "../lesson-content.js";
import {
  pageMetadata,
  publicRoutes,
  validateSiteURL,
  structuredData,
  defaultSiteURL,
} from "../seo.js";
import { renderPage, sitemap, llmsText } from "../tools/pages.mjs";

test("each of the 148 real lessons has a unique canonical and indexable metadata", () => {
  const routes = publicRoutes();
  assert.equal(routes.length, 163);
  assert.equal(new Set(routes).size, routes.length);
  const titles = new Set();
  for (const route of routes) {
    const m = pageMetadata(route);
    assert.ok(m.index, route);
    assert.notEqual(m.kind, "missing", route);
    assert.equal(m.canonical, defaultSiteURL + route);
    assert.ok(!titles.has(m.title), m.title);
    titles.add(m.title);
    const data = structuredData(m);
    assert.equal(data.url, m.canonical);
    assert.equal(data.inLanguage, "ru");
  }
});
test("legacy URLs canonicalize to the corresponding existing lessons and courses", () => {
  assert.equal(pageMetadata("/1.html").canonical, defaultSiteURL + "/lesson/1");
  assert.equal(
    pageMetadata("/python.html").canonical,
    defaultSiteURL + "/courses/python",
  );
  assert.equal(
    pageMetadata("/courses/ai/lesson/1").canonical,
    defaultSiteURL + "/lesson/1",
  );
  assert.equal(
    pageMetadata("/learn?utm_source=test").canonical,
    defaultSiteURL + "/",
  );
  assert.equal(pageMetadata("/courses/python/lesson/999").kind, "missing");
});
test("private and unknown pages are excluded from indexing and structured public claims", () => {
  for (const path of [
    "/account",
    "/profile",
    "/progress",
    "/shop",
    "/companion",
    "/missing",
  ]) {
    const m = pageMetadata(path);
    assert.equal(m.index, false, path);
    assert.equal(structuredData(m), null, path);
    assert.ok(!publicRoutes().includes(path), path);
  }
});
test("the deployment origin is validated and consistently used in discovery files", () => {
  const origin = "https://example.test";
  for (const value of [
    "http://example.test",
    "https://example.test/path",
    "https://u:p@example.test",
    "https://example.test?x=1",
  ])
    assert.throws(() => validateSiteURL(value));
  assert.equal(validateSiteURL(origin + "/"), origin);
  const xml = sitemap(origin);
  assert.equal([...xml.matchAll(/<loc>/g)].length, 163);
  assert.ok(!xml.includes(defaultSiteURL));
  assert.ok(llmsText(origin).includes(origin + "/about"));
});
test("static lesson text is readable without scripts and all 148 pages can be generated", async () => {
  const template = await readFile(
    new URL("../index.html", import.meta.url),
    "utf8",
  );
  let lessons = 0;
  for (const route of publicRoutes()) {
    const m = pageMetadata(route),
      html = renderPage(template, route);
    assert.ok(!html.includes("<!-- ST:"), route);
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
    assert.doesNotMatch(html, /<[a-z][^>]*\son(?:click|load|error)\s*=/i);
    if (m.kind === "lesson") {
      lessons++;
      assert.ok(html.includes(m.lesson.title));
      assert.ok(html.includes("Практик") || html.includes("Практич"));
      assert.ok(html.includes("<noscript>"));
    }
    if (m.kind === "about") {
      assert.ok(html.includes("FAQPage"));
      assert.ok(!html.includes("<noscript>"));
    }
  }
  assert.equal(lessons, 148);
});
test("the C++ final rewards working code rather than the length of a project name", () => {
  const c = courses.find((c) => c.id === "cpp");
  const q = c.modules.flatMap((m) => m.lessons).find((l) => l.id === "21")
    .quiz[0];
  const d = full.courses
    .find((c) => c.id === "cpp")
    .modules.flatMap((m) => m.lessons)
    .find((l) => l.id === "21");
  assert.equal(q.options[q.correct], "Работающий проект и тесты");
  assert.equal(d.options[d.correct], "Работающий проект и тесты");
});

test("build validation rejects privileged keys before writing the public bundle", async () => {
  const { publicSupabaseOrigin } = await import("../tools/build.mjs");
  const url = "https://staging-example.supabase.co";
  assert.equal(publicSupabaseOrigin(url, "sb_publishable_" + "fixture"), url);
  assert.throws(() => publicSupabaseOrigin(url, "sb_" + "secret_" + "fixture"));
  const token = (role) =>
    "fixture." +
    Buffer.from(JSON.stringify({ role })).toString("base64url") +
    ".fixture";
  assert.equal(publicSupabaseOrigin(url, token("anon")), url);
  assert.throws(() => publicSupabaseOrigin(url, token("service_role")));
  assert.throws(() =>
    publicSupabaseOrigin("https://example.test/; script-src *", ""),
  );
});
