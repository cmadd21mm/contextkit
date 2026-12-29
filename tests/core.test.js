import test from "node:test";
import assert from "node:assert/strict";
import ignore from "ignore";
import { filterPath, pack, block, tokens } from "../core.js";
test("filters dotfiles, keys and ignored paths", () => {
  for (const path of [
    "a/.env",
    "src/key.pem",
    "node_modules/a.js",
    "private/a.js",
  ])
    assert.equal(filterPath(path, ignore().add("private/")), false);
});
test("quotes nested fences", () =>
  assert.ok(block("main.md", "\x60\x60\x60").includes("\x60".repeat(4))));
test("packs whole files only", () => {
  const f = {
    checked: true,
    path: "a.js",
    content: "a long test",
    cost: tokens("a long test"),
  };
  assert.equal(pack([f], 1, "").text, "");
  assert.equal(pack([f], 20, "a.js").text, "");
  assert.equal(pack([f], f.cost, "").text, f.content);
});

test("excludes common service credentials without blocking nearby source", () => {
  for (const path of [
    "config/prod.secrets.json",
    "client_secret.json",
    "service-account.json",
    "id_ecdsa",
    "release.keystore",
    "AuthKey.p8",
  ])
    assert.equal(filterPath(path, ignore()), false, path);
  assert.equal(filterPath("src/session.js", ignore()), true);
});
test("an oversized first file does not starve a smaller one", () => {
  const files = ["large text ".repeat(30), "hello"].map((content, i) => ({
    path: i + ".txt",
    content,
    cost: tokens(content),
    checked: true,
  }));
  const result = pack(files, 1, "");
  assert.deepEqual(result.skipped, ["0.txt"]);
  assert.deepEqual(result.included, ["1.txt"]);
});

import { scan, preset } from "../core.js";
import { readdirSync, readFileSync } from "node:fs";
test("account for every fixture path and respect nested rules", async () => {
  const root = new URL("../fixture/", import.meta.url);
  const entries = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => {
      const name = join(e.parentPath, e.name);
      return {
        path: name.split("/fixture/")[1],
        f: new Blob([readFileSync(name)]),
      };
    });
  const accepted = [];
  const report = await scan(entries, (p) => accepted.push(p));
  assert.equal(report.length, 7);
  assert.deepEqual(accepted.sort(), [
    "src/keep.generated",
    "src/secretSanta.ts",
    "src/secretary.js",
  ]);
  assert.equal(
    report.find((r) => r.path === "src/local.js").reason,
    "Ignored by src/.gitignore",
  );
});
test("skips without reading, fails closed and reports bad data", async () => {
  const f = new Blob(["x"]);
  const rows = await scan(
    [
      { path: "secret.txt", f: null },
      { path: "big", f: { size: 250001 } },
      { path: "bad", f: new Blob([new Uint8Array([255])]) },
      { path: "bin", f: new Blob(["\0"]) },
      { path: "a/.gitignore", f: { size: 100001 } },
      { path: "a/b", f },
    ],
    () => assert.fail(),
  );
  assert.deepEqual(
    rows.map((r) => r.reason),
    [
      "Credential-like name",
      "Over 250 KB",
      "Unreadable or invalid UTF-8",
      "Binary data",
      "Hidden path",
      "Unreadable or oversized a/.gitignore",
    ],
  );
});
test("validate selection presets", () => {
  const data = { version: 1, limit: 100, selected: ["src/main.js"], extra: "" };
  assert.deepEqual(preset(data), data);
  for (const selected of [["../x"], ["/absolute"], ["secret.txt"], null])
    assert.throws(() => preset({ ...data, selected }));
});
import { join } from "node:path";
