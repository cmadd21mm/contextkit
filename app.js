import { $, save, copy, note } from "./ui.js";
import { scan, preset, pack, tokens, block } from "./core.js";

let files = [];
const statusFields = new Map();
function add(path, body) {
  const content = block(path, body);
  files.push({ path, content, cost: tokens(content), checked: true });
}
let lineCount = 0;
function updateGutter() {
  const preview = $("preview");
  // Only draw visible line numbers, even for multi-megabyte bundles.
  const height = parseFloat(getComputedStyle(preview).lineHeight);
  const start = Math.floor(preview.scrollTop / height);
  const visible = Math.ceil(preview.clientHeight / height) + 1;
  $("lines").textContent = Array.from({ length: visible }, (_, i) =>
    start + i < lineCount ? String(start + i + 1) : " ",
  ).join("\n");
  $("lines").scrollTop = preview.scrollTop % height;
}
$("preview").onscroll = updateGutter;
new ResizeObserver(updateGutter).observe($("preview"));
function render() {
  lineCount = 0;
  $("preview").value = "";
  $("copy").disabled = $("save").disabled = true;
  note("");
  $("count").textContent = "Check budget";
  $("usage").value = 0;
  $("included").textContent = "";
  for (const field of statusFields.values()) field.textContent = "—";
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
    const packed = new Set(r.included);
    const over = new Set(r.skipped);
    for (const [f, field] of statusFields) {
      const status = !f.checked
        ? "Off"
        : packed.has(f.path)
          ? "Packed"
          : over.has(f.path)
            ? "Over budget"
            : "Excluded";
      field.textContent = status + " · " + f.cost.toLocaleString();
      field.dataset.state = status;
    }
    $("preview").value = r.text;
    lineCount = r.text ? r.text.split("\n").length : 0;
    $("copy").disabled = $("save").disabled = !r.text;
  } catch (e) {
    note(e.message);
  } finally {
    updateGutter();
  }
}
function visible() {
  return files.filter((f) =>
    f.path.toLowerCase().includes($("filter").value.toLowerCase()),
  );
}
function list() {
  statusFields.clear();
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
    statusFields.set(f, n);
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
  display([]);
  $("load").disabled = true;
  $("exportPreset").disabled = true;
  files = [];
  $("info").textContent = "Reading files…";
  $("filter").value = "";
  list();
  render();
  try {
    const report = await scan(entries, add);
    display(report);
    $("info").textContent =
      files.length +
      " readable · " +
      report.length +
      " skipped · " +
      entries.length +
      " total";
    list();
    render();
  } catch (e) {
    files = [];
    list();
    render();
    note(e.message);
  } finally {
    $("choose").disabled = false;
    $("load").disabled = false;
    $("exportPreset").disabled = false;
  }
};
$("choose").onclick = () => $("files").click();
$("filter").oninput = () => {
  list();
  render();
};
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

let skipped = [];
function display(report) {
  skipped = report;
  $("audit").hidden = !report.length;
  $("summary").textContent = "Skipped paths (" + report.length + ")";
  $("find").value = "";
  searchReport();
}
function searchReport() {
  const q = $("find").value.toLowerCase();
  const matched = skipped.filter(({ path, reason }) =>
    (path + " " + reason).toLowerCase().includes(q),
  );
  $("report").textContent =
    matched
      .slice(0, 200)
      .map(({ path, reason }) => reason + "  ·  " + path)
      .join("\n") +
    (matched.length > 200
      ? "\nShowing 200 of " +
        matched.length +
        ". Narrow your search or download all."
      : "");
}
$("find").oninput = searchReport;
$("downloadReport").onclick = () =>
  save(JSON.stringify(skipped, null, 2), "skipped-paths.json");
$("exportPreset").onclick = () => {
  try {
    const data = preset({
      version: 1,
      limit: $("limit").valueAsNumber,
      extra: $("ignore").value,
      selected: files.filter((f) => f.checked).map((f) => f.path),
    });
    save(JSON.stringify(data, null, 2), "context-preset.json");
  } catch {
    note("Check your budget and keep exclusions under 10,000 characters.");
  }
};
$("load").onclick = () => $("preset").click();
$("preset").onchange = async (e) => {
  const file = e.target.files[0],
    current = files;
  e.target.value = "";
  if (!file) return;
  try {
    if (file.size > 2e6) throw Error();
    const data = preset(JSON.parse(await file.text()));
    if (current !== files) return;
    const wanted = new Set(data.selected);
    const proposed = files.map((f) => ({ ...f, checked: wanted.has(f.path) }));
    pack(proposed, data.limit, data.extra);
    $("limit").value = data.limit;
    $("ignore").value = data.extra;
    for (const f of files) {
      f.checked = wanted.delete(f.path);
    }
    list();
    render();
    note(
      data.selected.length -
        wanted.size +
        " selected · " +
        wanted.size +
        " unavailable. Review the bundle before sharing.",
    );
  } catch {
    note(
      "Could not load this preset. Choose a valid ContextKit JSON file under 2 MB.",
    );
  }
};
