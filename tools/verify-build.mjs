import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { createHash } from "node:crypto";
import { knownRoutes, publicRoutes } from "./pages.mjs";
const base = process.env.TEST_URL || "http://localhost:3000";
async function walk(dir, prefix = "") {
  let result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const name = join(prefix, entry.name);
    if (entry.isDirectory())
      result.push(...(await walk(join(dir, entry.name), name)));
    else result.push(name);
  }
  return result;
}
const files = await walk("dist"),
  issues = [],
  urls = new Set([...knownRoutes]);
for (const file of files)
  if (!["_headers", "_redirects"].includes(file))
    urls.add("/" + file.replaceAll("\\", "/"));
for (const file of files.filter((f) => f.endsWith(".html"))) {
  const html = await readFile(join("dist", file), "utf8");
  for (const m of html.matchAll(/(?:src|href)="(\/[^"#?]+)(?:[^"#]*)"/g))
    urls.add(m[1]);
}
const entries = [...urls],
  results = [];
let cursor = 0;
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (cursor < entries.length) {
      const url = entries[cursor++];
      try {
        const r = await fetch(base + url),
          type = r.headers.get("content-type") || "",
          body = Buffer.from(await r.arrayBuffer());
        let expectedStatus = 200;
        if (r.status !== expectedStatus || !body.length)
          issues.push({
            url,
            status: r.status,
            expectedStatus,
            empty: !body.length,
          });
        const extension = extname(url);
        if (extension === ".js" && !type.includes("javascript"))
          issues.push({ url, mime: type });
        if (extension === ".css" && !type.includes("text/css"))
          issues.push({ url, mime: type });
        if (
          !r.headers.get("x-content-type-options") &&
          !url.startsWith("/index")
        )
          issues.push({ url, headers: "nosniff missing" });
        results.push({ url, status: r.status, bytes: body.length });
      } catch (e) {
        issues.push({ url, error: e.message });
      }
    }
  }),
);
const info = JSON.parse(await readFile("dist/version.json", "utf8")),
  sitemap = await readFile("dist/sitemap.xml", "utf8");
for (const path of publicRoutes())
  if (!sitemap.includes(`<loc>${info.siteURL + path}</loc>`))
    issues.push({ path, seo: "missing sitemap entry" });
for (const file of files)
  if (
    /(?:^|\/)(?:tests|tools|artifacts|node_modules)(?:\/|$)|\.map$|auth-config\.js$|^courses\.js$|^lesson-content\.js$/.test(
      file,
    )
  )
    issues.push({ file, packaging: "internal source in dist" });
const manifest = [];
for (const file of files.sort()) {
  manifest.push(
    `${createHash("sha256")
      .update(await readFile(join("dist", file)))
      .digest("hex")}  ${file.replaceAll("\\", "/")}`,
  );
}
await writeFile("artifacts/build-manifest.sha256", manifest.join("\n") + "\n");
const result = {
  base,
  version: info.version,
  siteURL: info.siteURL,
  checked: urls.size,
  files: files.length,
  indexablePages: publicRoutes().length,
  issues,
};
await writeFile(
  "artifacts/build-check.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log(result);
if (issues.length) process.exitCode = 1;
