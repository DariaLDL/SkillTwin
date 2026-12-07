import { build, transform } from "esbuild";
import {
  readFile,
  readdir,
  cp,
  mkdir,
  rm,
  writeFile,
  lstat,
} from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, resolve, relative, join } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
import { SUPABASE_URL, SUPABASE_PUBLIC_KEY } from "../auth-config.js";
import {
  renderPage,
  knownRoutes,
  sitemap,
  llmsText,
  defaultSiteURL,
  validateSiteURL,
} from "./pages.mjs";
const hash = (data) =>
  createHash("sha256").update(data).digest("hex").slice(0, 12);
export function publicSupabaseOrigin(url, key) {
  if (key && !key.startsWith("sb_publishable_")) {
    let role;
    try {
      role = JSON.parse(
        Buffer.from(key.split(".")[1], "base64url").toString(),
      ).role;
    } catch {}
    if (role !== "anon")
      throw Error("Only a Supabase public client key may be bundled");
  }
  if (!url) return "";
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url))
    throw Error("Invalid Supabase public project URL");
  return new URL(url).origin;
}
export async function buildSite({
  outdir = "dist",
  siteURL = process.env.SITE_URL || defaultSiteURL,
} = {}) {
  const origin = validateSiteURL(siteURL);
  const supabase = publicSupabaseOrigin(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
  if (resolve(outdir) !== resolve("dist"))
    throw Error("Build output must be the project dist directory");
  await rm(outdir, { recursive: true, force: true });
  await mkdir(join(outdir, "assets"), { recursive: true });
  await cp("assets", join(outdir, "assets"), {
    recursive: true,
    filter: async (file) => {
      const metadata = await lstat(file);
      return (
        !file.split(/[\\/]/).some((part) => part.startsWith(".")) &&
        !metadata.isSymbolicLink() &&
        (metadata.isDirectory() ||
          /\.(png|svg|jpe?g|webp|woff2|txt)$/i.test(file))
      );
    },
  });
  const model = await build({
    entryPoints: { character: "character.js" },
    outdir: join(outdir, "assets"),
    entryNames: "[name]-[hash]",
    bundle: true,
    format: "esm",
    minify: true,
    target: ["es2020"],
    metafile: true,
    legalComments: "none",
  });
  const modelFile = Object.keys(model.metafile.outputs).find(
    (f) => model.metafile.outputs[f].entryPoint === "character.js",
  );
  const modern = await build({
    entryPoints: {
      app: "skilltwin-v2.js",
      account: "account.js",
      cloud: "cloud.js",
      supabase: "supabase-client.js",
    },
    outdir: join(outdir, "assets"),
    entryNames: "[name]-[hash]",
    chunkNames: "chunk-[hash]",
    bundle: true,
    splitting: true,
    format: "esm",
    minify: true,
    target: ["es2020"],
    metafile: true,
    legalComments: "none",
    plugins: [
      {
        name: "shared-character-facade",
        setup(b) {
          b.onResolve(
            { filter: /^\.\/(character-loader|bear-fallback)\.js$/ },
            (args) => ({ path: "../" + args.path.slice(2), external: true }),
          );
        },
      },
    ],
  });
  const packages = new Set(
    [
      ...Object.keys(model.metafile.inputs),
      ...Object.keys(modern.metafile.inputs),
    ]
      .map((file) => file.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1])
      .filter(Boolean),
  );
  const notices = [];
  for (const name of [...packages].sort()) {
    const root = join("node_modules", name);
    const metadata = JSON.parse(
      await readFile(join(root, "package.json"), "utf8"),
    );
    const license = (await readdir(root)).find((file) =>
      /^licen[cs]e(?:\.|$)/i.test(file),
    );
    if (!license)
      throw Error(`License text missing for bundled dependency ${name}`);
    notices.push(
      `${name} ${metadata.version}\n${await readFile(join(root, license), "utf8")}`,
    );
  }
  await writeFile(
    join(outdir, "assets/THIRD-PARTY-NOTICES.txt"),
    notices.join("\n\n--------------------\n\n"),
  );
  const assets = {
    character: "/" + relative(outdir, modelFile).replaceAll("\\", "/"),
  };
  for (const [file, info] of Object.entries(modern.metafile.outputs)) {
    const name = {
      "skilltwin-v2.js": "app",
      "account.js": "account",
      "cloud.js": "cloud",
      "supabase-client.js": "supabase",
      "lesson-content.js": "lessons",
    }[info.entryPoint];
    if (name) assets[name] = "/" + relative(outdir, file).replaceAll("\\", "/");
  }
  for (const file of [
    "character-loader.js",
    "character-motions.js",
    "bear-fallback.js",
  ]) {
    let source = await readFile(file, "utf8");
    if (file === "character-loader.js")
      source = source.replace("./assets/character.bundle.js", assets.character);
    await writeFile(
      join(outdir, file),
      (
        await transform(source, {
          minify: true,
          target: "es2020",
          format: "esm",
          legalComments: "none",
        })
      ).code,
    );
  }
  // The explicitly invoked classic mode remains available; it is never loaded by modern routes.
  for (const file of [
    "legacy.js",
    "legacy.css",
    "google843716f419fb43f1.html",
    "_redirects",
  ])
    await cp(file, join(outdir, file));
  await writeFile(
    join(outdir, "_headers"),
    (await readFile("_headers", "utf8"))
      .replaceAll("{{SUPABASE_ORIGIN}}", supabase)
      .replaceAll("{{SUPABASE_SOCKET}}", supabase.replace(/^https:/, "wss:")),
  );
  const css = (
    await transform(
      (await readFile("skilltwin-v2.css", "utf8")) +
        "\n" +
        (await readFile("skilltwin-3.css", "utf8")) +
        "\n" +
        (await readFile("liquid-glass.css", "utf8")) +
        "\n" +
        (await readFile("electric.css", "utf8")),
      {
        loader: "css",
        minify: true,
        target: ["es2020"],
        legalComments: "none",
      },
    )
  ).code;
  assets.css = `/assets/app-${hash(css)}.css`;
  await writeFile(join(outdir, assets.css), css);
  const boot = (
    await transform(await readFile("boot.js", "utf8"), {
      minify: true,
      target: "es2020",
      legalComments: "none",
    })
  ).code;
  assets.boot = `/assets/boot-${hash(boot)}.js`;
  await writeFile(join(outdir, assets.boot), boot);
  const template = await readFile("index.html", "utf8");
  for (const route of knownRoutes) {
    if (route === "/index") continue;
    const file = route === "/" ? "index.html" : route.slice(1) + ".html";
    await mkdir(dirname(join(outdir, file)), { recursive: true });
    await writeFile(
      join(outdir, file),
      renderPage(template, route, { origin, assets }),
    );
  }
  await writeFile(
    join(outdir, "404.html"),
    renderPage(template, "/404", { origin, assets }),
  );
  await writeFile(join(outdir, "sitemap.xml"), sitemap(origin));
  await writeFile(
    join(outdir, "robots.txt"),
    `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`,
  );
  await writeFile(join(outdir, "llms.txt"), llmsText(origin));
  const info = {
    version: "3.0.0",
    builtAt: new Date().toISOString(),
    siteURL: origin,
    assets,
  };
  await writeFile(join(outdir, "version.json"), JSON.stringify(info, null, 2));
  const outputs = { ...model.metafile.outputs, ...modern.metafile.outputs };
  await mkdir("artifacts", { recursive: true });
  const sizes = {};
  for (const [file, value] of Object.entries(outputs)) {
    const bytes = await readFile(file);
    sizes[relative(outdir, file)] = {
      bytes: value.bytes,
      gzipBytes: gzipSync(bytes).length,
      brotliBytes: brotliCompressSync(bytes, {
        params: { [constants.BROTLI_PARAM_QUALITY]: 4 },
      }).length,
      entryPoint: value.entryPoint,
    };
  }
  await writeFile(
    "artifacts/bundle-report.json",
    JSON.stringify(
      {
        version: info.version,
        siteURL: origin,
        assets,
        outputs: sizes,
      },
      null,
      2,
    ),
  );
  console.log(`SkillTwin ${info.version}: static build ready in ${outdir}/`);
  return info;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  await buildSite();
