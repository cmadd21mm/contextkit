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
