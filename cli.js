#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFile, realpath, lstat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { scan, block, pack, tokens } from "./core.js";
const [dir = ".", limit = "16000", mode = "--all"] = process.argv.slice(2);
if (!["--all", "--changed"].includes(mode))
  throw Error("Usage: node cli.js REPO LIMIT [--changed]");
const root = await realpath(dir);
const git = (...args) =>
  execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
if ((await realpath(git("rev-parse", "--show-toplevel").trim())) !== root)
  throw Error("Choose the repository root");
const paths = git("ls-files", "-z").split("\0").filter(Boolean);
const changed =
  mode === "--changed"
    ? new Set(
        git(
          "diff",
          "--name-only",
          "-z",
          "--diff-filter=ACMRT",
          "HEAD",
          "--",
        ).split("\0"),
      )
    : null;
const entries = [];
for (const path of new Set(paths)) {
  if (changed && !changed.has(path) && !/(^|\/)\.gitignore$/.test(path))
    continue;
  const full = join(root, path);
  if (!full.startsWith(root + "/") || resolve(root, path) !== full) continue;
  const info = await lstat(full).catch(() => null);
  if (!info?.isFile() || (await realpath(full)) !== full) continue;
  entries.push({
    path,
    f: { size: info.size, arrayBuffer: () => readFile(full) },
  });
}
const files = [];
const report = await scan(entries, (path, text) => {
  const content = block(path, text);
  files.push({ path, content, checked: true, cost: tokens(content) });
});
const result = pack(files, Number(limit), "");
console.error(
  JSON.stringify(
    {
      tokens: result.used,
      included: result.included,
      overBudget: result.skipped,
      skipped: report,
    },
    null,
    2,
  ),
);
process.stdout.write(result.text);
