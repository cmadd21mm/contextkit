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
