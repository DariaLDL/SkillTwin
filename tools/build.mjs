import { build } from "esbuild";
import { readdir, cp, mkdir, rm, writeFile } from "node:fs/promises";
await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await build({
  entryPoints: ["character.js"],
  outfile: "assets/character.bundle.js",
  bundle: true,
  format: "esm",
  minify: true,
});
for (const f of await readdir("."))
  if (
    /\.(html|js|css|xml|txt)$/.test(f) ||
    ["_redirects", "_headers", "assets"].includes(f)
  )
    if (
      ![
        "character.js",
        "playwright.config.js",
        "playwright.iphone.config.js",
      ].includes(f)
    )
      await cp(f, "dist/" + f, { recursive: true });
await writeFile(
  "dist/version.json",
  JSON.stringify({ version: "3.0.0", builtAt: new Date().toISOString() }),
);
console.log("SkillTwin 3.0 static build ready: dist/");
