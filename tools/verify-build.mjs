import { readdir, readFile, writeFile } from "node:fs/promises";
import { extname } from "node:path";
const base = process.env.TEST_URL || "http://localhost:3000",
  urls = new Set([
    "/learn",
    "/account",
    "/lesson/1",
    "/courses/python/lesson/1",
    "/courses/python",
    "/achievements",
  ]);
for (const f of await readdir("dist"))
  if (f.endsWith(".html")) {
    urls.add("/" + f);
    const html = await readFile("dist/" + f, "utf8");
    for (const m of html.matchAll(/(?:src|href)="(\/[^"?#]+)"/g))
      if ([".js", ".css", ".svg", ".woff2"].includes(extname(m[1])))
        urls.add(m[1]);
  }
for (const f of await readdir("dist")) if (f.endsWith(".js")) urls.add("/" + f);
const issues = [];
for (const url of urls) {
  const r = await fetch(base + url);
  const type = r.headers.get("content-type") || "";
  const body = await r.arrayBuffer();
  if (!r.ok || !body.byteLength)
    issues.push({ url, status: r.status, empty: !body.byteLength });
  if (url.endsWith(".js") && !type.includes("javascript"))
    issues.push({ url, mime: type });
  if (url.endsWith(".css") && !type.includes("text/css"))
    issues.push({ url, mime: type });
}
const result = { base, checked: urls.size, issues };
await writeFile("artifacts/build-check.json", JSON.stringify(result, null, 2));
console.log(result);
if (issues.length) process.exitCode = 1;
