import { readdir, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
const files = [];
async function visit(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${item.name}`;
    if (item.isDirectory()) {
      if (!["generated", "node_modules"].includes(item.name)) await visit(path);
    } else if (/\.(ts|tsx|js|mjs)$/.test(item.name) && !item.name.includes(".gen.")) {
      const head = (await readFile(path, "utf8"))
        .split("\n")
        .filter((line) => /^\s*(\/\/|\/\*|\*)/.test(line))
        .slice(0, 12)
        .join("\n");
      if (!/automatically generated|auto-generated|@generated|DO NOT EDIT/i.test(head))
        files.push(path);
    }
  }
}
await visit("src");
await visit("scripts");
await visit("supabase/functions");
files.push("eslint.config.js", "vite.config.ts", "vitest.config.ts", "package.json");
const result = spawnSync(
  process.execPath,
  [
    "node_modules/prettier/bin/prettier.cjs",
    process.argv.includes("--check") ? "--check" : "--write",
    ...files,
  ],
  { stdio: "inherit" },
);
process.exitCode = result.status ?? 1;
