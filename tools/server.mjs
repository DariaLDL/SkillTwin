import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
import { buildSite } from "./build.mjs";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
};
function headerRules(source) {
  const rules = [];
  let current;
  for (const raw of source.split("\n")) {
    if (!raw.trim() || raw.trimStart().startsWith("#")) continue;
    if (raw.startsWith("/")) {
      current = {
        pattern: new RegExp(
          "^" +
            raw
              .trim()
              .split("*")
              .map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
              .join(".*") +
            "$",
        ),
        headers: {},
      };
      rules.push(current);
    } else if (current) {
      const i = raw.indexOf(":");
      if (i > 0)
        current.headers[raw.slice(0, i).trim()] = raw.slice(i + 1).trim();
    }
  }
  return rules;
}
export async function createStaticServer({ root = "dist" } = {}) {
  const directory = resolve(root),
    rules = headerRules(await readFile(join(directory, "_headers"), "utf8")),
    compressed = new Map();
  return http.createServer(async (req, res) => {
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405, { Allow: "GET, HEAD" });
      res.end();
      return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
    } catch {
      res.writeHead(400);
      res.end();
      return;
    }
    // Build metadata and test infrastructure never become public file endpoints.
    if (
      pathname.split("/").some((part) => part.startsWith(".")) ||
      /(?:^|\/)(?:node_modules|tests|tools|artifacts)(?:\/|$)/.test(pathname) ||
      /\.(?:map|env|pem|key)$/i.test(pathname) ||
      ["/_headers", "/_redirects"].includes(pathname)
    ) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    if (pathname === "/index" || pathname === "/index.html") {
      res.writeHead(301, {
        Location: "/" + new URL(req.url, "http://localhost").search,
      });
      res.end();
      return;
    }
    let file = resolve(join(directory, pathname)),
      status = 200;
    if (relative(directory, file).startsWith("..")) {
      res.writeHead(404);
      res.end();
      return;
    }
    if (pathname === "/") file = join(directory, "index.html");
    else if (!extname(file)) file = file.replace(/\/$/, "") + ".html";
    try {
      if (!(await stat(file)).isFile()) throw Error("Not a file");
    } catch {
      status = 404;
      file = join(directory, "404.html");
    }
    try {
      const metadata = await stat(file),
        raw = await readFile(file),
        extension = extname(file),
        etag =
          '"' +
          createHash("sha256").update(raw).digest("hex").slice(0, 24) +
          '"';
      const headers = {
        "Content-Type": mime[extension] || "application/octet-stream",
        "Cache-Control": "no-cache",
        ETag: etag,
      };
      for (const rule of rules)
        if (rule.pattern.test(pathname)) Object.assign(headers, rule.headers);
      if (status === 404) headers["X-Robots-Tag"] = "noindex";
      if (req.headers["if-none-match"] === etag && status === 200) {
        res.writeHead(304, headers);
        res.end();
        return;
      }
      let body = raw;
      const encoding = /\bbr\b/.test(req.headers["accept-encoding"] || "")
        ? "br"
        : /\bgzip\b/.test(req.headers["accept-encoding"] || "")
          ? "gzip"
          : "";
      if (
        encoding &&
        /\.(html|js|css|json|xml|txt|svg)$/.test(file) &&
        raw.length > 700
      ) {
        const key = file + ":" + metadata.mtimeMs + ":" + encoding;
        body = compressed.get(key);
        if (!body) {
          body =
            encoding === "br"
              ? brotliCompressSync(raw, {
                  params: { [constants.BROTLI_PARAM_QUALITY]: 4 },
                })
              : gzipSync(raw);
          if (compressed.size >= 64)
            compressed.delete(compressed.keys().next().value);
          compressed.set(key, body);
        }
        headers["Content-Encoding"] = encoding;
        headers.Vary = "Accept-Encoding";
      }
      headers["Content-Length"] = body.length;
      res.writeHead(status, headers);
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Unable to serve this page");
    }
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  if (!process.argv.includes("--dist")) await buildSite();
  const server = await createStaticServer({
    root: process.env.STATIC_ROOT || "dist",
  });
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, "0.0.0.0", () =>
    console.log(`SkillTwin 3.0 → http://localhost:${port}`),
  );
}
