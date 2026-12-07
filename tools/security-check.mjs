import {
  readFile,
  writeFile,
  mkdir,
  mkdtemp,
  copyFile,
  rm,
} from "node:fs/promises";
import { join, dirname, relative } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
const version = "8.30.1",
  cache = join(tmpdir(), "skilltwin-gitleaks");
let binary = process.env.GITLEAKS_BINARY || join(cache, "gitleaks");
if (spawnSync(binary, ["version"], { encoding: "utf8" }).status !== 0) {
  if (process.env.GITLEAKS_BINARY)
    throw Error("GITLEAKS_BINARY is not executable");
  if (process.platform !== "linux" || process.arch !== "x64")
    throw Error("Install Gitleaks and set GITLEAKS_BINARY to its executable");
  await mkdir(cache, { recursive: true });
  const name = `gitleaks_${version}_linux_x64.tar.gz`,
    base = `https://github.com/gitleaks/gitleaks/releases/download/v${version}/`;
  const checks = await fetch(base + `gitleaks_${version}_checksums.txt`);
  if (!checks.ok) throw Error("Unable to fetch Gitleaks checksums");
  const checksum = (await checks.text())
    .split("\n")
    .find((line) => line.endsWith(name))
    ?.split(/\s+/)[0];
  const response = await fetch(base + name);
  if (!response.ok) throw Error("Unable to fetch Gitleaks");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (
    !checksum ||
    createHash("sha256").update(bytes).digest("hex") !== checksum
  )
    throw Error("Gitleaks checksum mismatch");
  const archive = join(cache, name);
  await writeFile(archive, bytes);
  const unpack = spawnSync("tar", ["-xzf", archive, "-C", cache, "gitleaks"]);
  if (unpack.status !== 0) throw Error("Unable to extract Gitleaks");
  await rm(archive);
}
const actual = spawnSync(binary, ["version"], {
  encoding: "utf8",
}).stdout.trim();
const temp = await mkdtemp(join(tmpdir(), "skilltwin-security-")),
  snapshot = join(temp, "source");
await mkdir(snapshot);
const listed = spawnSync(
  "git",
  ["ls-files", "-co", "--exclude-standard", "-z"],
  { encoding: "utf8" },
);
if (listed.status !== 0) throw Error("Unable to enumerate repository files");
let sourceFiles = 0;
const digest = createHash("sha256");
for (const file of [
  ...new Set(listed.stdout.split("\0").filter(Boolean)),
].sort()) {
  let bytes;
  try {
    bytes = await readFile(file);
  } catch (e) {
    if (e.code === "ENOENT") continue;
    throw e;
  }
  if (bytes.subarray(0, 8000).includes(0)) continue;
  const target = join(snapshot, file);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(file, target);
  sourceFiles++;
  digest.update(file + "\0").update(bytes);
}
const checks = [];
try {
  for (const [scope, args] of [
    ["history", ["git", "--log-opts=--all", "."]],
    ["working-tree", ["dir", snapshot]],
    ["public-build", ["dir", "dist"]],
  ]) {
    const report = join(temp, scope + ".json"),
      result = spawnSync(
        binary,
        [
          ...args,
          "--redact",
          "--no-banner",
          "--report-format",
          "json",
          "--report-path",
          report,
        ],
        { encoding: "utf8" },
      );
    if (![0, 1].includes(result.status))
      throw Error(`Gitleaks ${scope} did not complete`);
    const findings = JSON.parse(await readFile(report, "utf8")).map((f) => ({
      file: relative(process.cwd(), f.File) || f.File,
      line: f.StartLine,
      rule: f.RuleID,
      commit: f.Commit || undefined,
    }));
    checks.push({ scope, findings });
  }
  const audit = spawnSync("npm", ["audit", "--json"], { encoding: "utf8" });
  let npm;
  try {
    npm = JSON.parse(audit.stdout);
  } catch {
    throw Error("npm audit did not return JSON");
  }
  if (npm.error || !npm.metadata)
    throw Error("npm audit unavailable; vulnerability status is unverified");
  const report = {
    recordedAt: new Date().toISOString(),
    gitleaksVersion: actual,
    sourceFiles,
    sourceSnapshotSHA256: digest.digest("hex"),
    checks,
    npm: {
      vulnerabilities: npm.metadata.vulnerabilities,
      dependencies: npm.metadata.dependencies,
      advisories: Object.entries(npm.vulnerabilities || {}).map(
        ([name, value]) => ({
          name,
          severity: value.severity,
          range: value.range,
        }),
      ),
    },
    publicClientConfiguration:
      "Supabase publishable browser key retained; no privileged key is included",
  };
  await writeFile(
    "artifacts/security-report.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(
    JSON.stringify({
      gitleaks: actual,
      scopes: checks.map((c) => ({
        scope: c.scope,
        findings: c.findings.length,
      })),
      npmVulnerabilities: npm.metadata.vulnerabilities.total,
    }),
  );
  if (
    checks.some((c) => c.findings.length) ||
    npm.metadata.vulnerabilities.total
  )
    process.exitCode = 1;
} finally {
  await rm(temp, { recursive: true, force: true });
}
