import { readdir } from "node:fs/promises";
// One process makes the standard node:test results visible in restricted CI too.
for (const file of (await readdir(new URL("../tests/", import.meta.url)))
  .filter((f) => f.endsWith(".test.mjs"))
  .sort())
  await import(new URL("../tests/" + file, import.meta.url));
