import { $, save, copy, note } from "./ui.js";
import { filterPath, pack, tokens, block } from "./core.js";
import ignore from "ignore";
let files = [];
function add(path, body) {
  const content = block(path, body);
  files.push({ path, content, cost: tokens(content), checked: true });
}
function render() {
  $("preview").value = "";
  $("copy").disabled = $("save").disabled = true;
  note("");
  try {
    const limit = $("limit").valueAsNumber;
    const r = pack(files, limit, $("ignore").value);
    $("count").textContent = r.used.toLocaleString() + " tokens";
    $("usage").max = limit;
    $("usage").value = r.used;
    $("included").textContent =
      r.included.length +
      " packed · " +
      r.skipped.length +
      " over budget" +
      (r.skipped.length ? " · " + r.skipped.slice(0, 4).join(", ") : "");
    $("preview").value = r.text;
    $("copy").disabled = $("save").disabled = !r.text;
  } catch (e) {
    note(e.message);
  }
}
function visible() {
  return files.filter((f) =>
    f.path.toLowerCase().includes($("filter").value.toLowerCase()),
  );
}
function list() {
  $("list").replaceChildren();
  for (const f of visible()) {
    let row = document.createElement("label"),
      check = document.createElement("input"),
      n = document.createElement("small");
    check.type = "checkbox";
    check.checked = f.checked;
    check.onchange = () => {
      f.checked = check.checked;
      render();
    };
    n.textContent = f.cost.toLocaleString();
    row.append(check, f.path, n);
    $("list").append(row);
  }
}
$("files").onchange = async (e) => {
  let entries = Array.from(e.target.files, (f) => ({
    path: f.webkitRelativePath.split("/").slice(1).join("/"),
    f,
  })).sort((a, b) => a.path.localeCompare(b.path));
  if (!entries.length) return;
  $("root").textContent = entries[0].f.webkitRelativePath.split("/")[0];
  e.target.value = "";
  $("choose").disabled = true;
  files = [];
  $("info").textContent = "Reading files…";
  $("filter").value = "";
  list();
  render();
  try {
    const root = ignore().add(
      (await entries
        .find((x) => x.path === ".gitignore" && x.f.size < 100000)
        ?.f.text()) || "",
    );
    let bytes = 0;
    for (const { path, f } of entries) {
      if (
        files.length >= 500 ||
        bytes + f.size > 5e6 ||
        f.size > 250000 ||
        !filterPath(path, root)
      )
        continue;
      let text;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(
          await f.arrayBuffer(),
        );
      } catch {
        continue;
      }
      if (text.includes("\x00")) continue;
      bytes += f.size;
      add(path, text);
    }
    $("info").textContent =
      files.length +
      " readable · " +
      (entries.length - files.length) +
      " skipped by type, root .gitignore, path or limits";
    list();
    render();
  } catch (e) {
    files = [];
    list();
    render();
    note(e.message);
  } finally {
    $("choose").disabled = false;
  }
};
$("choose").onclick = () => $("files").click();
$("filter").oninput = list;
$("none").onclick = () => {
  files.forEach((f) => (f.checked = false));
  list();
  render();
};
$("all").onclick = () => {
  visible().forEach((f) => (f.checked = true));
  list();
  render();
};
$("limit").oninput = $("ignore").oninput = render;
$("copy").onclick = () => copy($("preview").value);
$("save").onclick = () => save($("preview").value, "context.md");
add("README.md", "# Tide clock\nA local clock for the coast.");
add("src/clock.js", "export const hours = seconds => seconds / 3600");
add("tests/clock.js", "assert.equal(hours(7200), 2)");
list();
render();
