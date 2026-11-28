import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, join } from "node:path";
import { build } from "esbuild";
const dir = resolve(process.argv.includes("--dist") ? "dist" : ".");
if (!process.argv.includes("--dist"))
  await build({
    entryPoints: ["character.js"],
    outfile: "assets/character.bundle.js",
    bundle: true,
    format: "esm",
    minify: true,
  });
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".ico": "image/x-icon",
};
http
  .createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      let file = resolve(join(dir, path));
      if (file !== dir && !file.startsWith(dir + "/")) {
        res.writeHead(403);
        res.end();
        return;
      }
      if (!extname(file)) {
        try {
          await stat(file + ".html");
          file += ".html";
        } catch {
          file = join(dir, "index.html");
        }
      }
      const data = await readFile(file);
      res.writeHead(200, {
        "Content-Type": mime[extname(file)] || "application/octet-stream",
        "Cache-Control": "no-cache",
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  })
  .listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log(
      `SkillTwin 4.0 → http://localhost:${Number(process.env.PORT) || 3000}`,
    ),
  );
