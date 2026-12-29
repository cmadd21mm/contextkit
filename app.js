import { $, save, copy, note } from "./ui.js";
import {
  indexFiles,
  readText,
  priority,
  preset,
  pack,
  tokens,
  block,
} from "./core.js";

import { publicTree } from "./github.js";
let files = [],
  busy = false,
  ranked = false;
const ordered = () =>
  ranked
    ? files
        .slice()
        .sort(
          (a, b) =>
            priority(b.path, $("task").value) -
              priority(a.path, $("task").value) ||
            (a.cost ?? 0) - (b.cost ?? 0),
        )
    : files;
const folded = new Set();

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
    if (busy) return;
    const r = pack(ordered(), limit, $("ignore").value);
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
      field.textContent =
        status + " · " + (f.cost?.toLocaleString() ?? "unread");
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

function lock(value) {
  busy = value;
  for (const id of [
    "choose",
    "openGit",
    "load",
    "exportPreset",
    "suggest",
    "all",
    "none",
    "filter",
    "task",
    "preset",
    "files",
    "list",
  ])
    $(id).inert = value;
  if (value) {
    $("preview").value = "";
    $("copy").disabled = $("save").disabled = true;
  }
}
function list() {
  const scroll = $("list").scrollTop;
  statusFields.clear();
  $("list").replaceChildren();
  const groups = new Map();
  for (const f of visible()) {
    const dir = f.path.includes("/")
      ? f.path.slice(0, f.path.lastIndexOf("/"))
      : "";
    if (!groups.has(dir)) groups.set(dir, []);
    groups.get(dir).push(f);
  }
  let displayed = 0;
  for (const [dir, group] of groups) {
    let parent = $("list");
    if (dir) {
      const wrap = document.createElement("details"),
        top = document.createElement("summary");
      wrap.open = !folded.has(dir);
      top.textContent = dir + "/ · " + group.length;
      const toggle = document.createElement("button");
      toggle.textContent = group.every((f) => f.checked)
        ? "Clear folder"
        : "Select folder";
      toggle.onclick = (e) => {
        e.preventDefault();
        setGroup(group, !group.every((f) => f.checked));
      };
      top.append(toggle);
      wrap.append(top);
      parent.append(wrap);
      parent = wrap;
      wrap.ontoggle = () => {
        if (wrap.isConnected) {
          if (wrap.open) folded.delete(dir);
          else folded.add(dir);
        }
      };
    }
    for (const f of group) {
      if (displayed++ >= 1500) break;
      const row = document.createElement("label"),
        check = document.createElement("input"),
        field = document.createElement("small");
      check.type = "checkbox";
      check.checked = f.checked;
      check.setAttribute("aria-label", f.path);
      check.onchange = () => setGroup([f], check.checked, f.path);
      statusFields.set(f, field);
      row.append(check, f.path.split("/").at(-1), field);
      parent.append(row);
    }
    if (displayed >= 1500) {
      $("list").append("Showing 1,500 paths. Search to narrow the list.");
      break;
    }
  }
  $("list").scrollTop = scroll;
}
async function setGroup(group, on, focus, replace = false) {
  if (busy) return;
  lock(true);
  let skippedCount = 0,
    failed = 0;
  try {
    if (replace) files.forEach((f) => (f.checked = false));
    let n = 0,
      bytes = 0;
    for (const f of files)
      if (f.checked) {
        n++;
        bytes += f.f?.size ?? 0;
      }
    for (const f of group) {
      if (!on) {
        f.checked = false;
        continue;
      }
      if (f.checked) continue;
      if (n >= 500 || bytes + (f.f?.size ?? 0) > 5e6) {
        skippedCount++;
        continue;
      }
      if (f.content === undefined) {
        $("info").textContent = "Reading " + f.path;
        try {
          const content = block(f.path, await readText(f.f));
          f.content = content;
          f.cost = tokens(content);
        } catch (e) {
          failed++;
          if (!skipped.some((x) => x.path === f.path))
            skipped.push({ path: f.path, reason: e.message });
          continue;
        }
        skipped = skipped.filter((r) => r.path !== f.path);
      }
      f.checked = true;
      n++;
      bytes += f.f?.size ?? 0;
    }
    for (const f of files)
      if (!f.checked && f.f) {
        delete f.content;
        delete f.cost;
      }
  } finally {
    lock(false);
  }
  display(skipped);
  const unread = files.filter((f) => !f.checked).length;
  $("info").textContent =
    files.filter((f) => f.checked).length +
    " selected · " +
    unread +
    " off · " +
    files.length +
    " eligible paths";
  list();
  render();
  if (focus)
    for (const [f, field] of statusFields)
      if (f.path === focus) field.parentElement.querySelector("input").focus();
  if (skippedCount || failed)
    note(
      skippedCount +
        " beyond selection limits · " +
        failed +
        " unreadable. Clear files or select a narrower folder.",
    );
}
async function openTree(entries, label, remote) {
  if (busy) return;
  lock(true);
  $("info").textContent = "Indexing paths…";
  try {
    const { eligible, report } = await indexFiles(entries);
    files = eligible
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((e) => ({ ...e, checked: false }));
    $("root").textContent = label;
    folded.clear();
    $("filter").value = "";
    $("task").value = "";
    ranked = false;
    display(report);
    lock(false);
    if (
      !remote &&
      files.length <= 500 &&
      files.reduce((a, b) => a + b.f.size, 0) <= 5e6
    )
      await setGroup(files, true);
    else {
      $("info").textContent =
        files.length + " eligible paths · choose files or use Suggest";
      list();
      render();
    }
  } catch (e) {
    lock(false);
    render();
    note(e.message);
  }
}
$("files").onchange = (e) => {
  const entries = Array.from(e.target.files, (f) => ({
    path: f.webkitRelativePath.split("/").slice(1).join("/"),
    f,
  }));
  e.target.value = "";
  if (entries.length)
    openTree(entries, entries[0].f.webkitRelativePath.split("/")[0], false);
};
$("openGit").onclick = async () => {
  if (busy) return;
  lock(true);
  note("Reading public revision…");
  try {
    const { entries, label } = await publicTree($("url").value);
    lock(false);
    await openTree(entries, label, true);
  } catch (e) {
    lock(false);
    render();
    note(e.message);
  }
};
$("choose").onclick = () => $("files").click();
$("filter").oninput = () => {
  list();
  render();
};
$("none").onclick = () => setGroup(files, false);
$("all").onclick = () => setGroup(visible(), true);
$("suggest").onclick = () => {
  ranked = true;
  const paths = new Set(visible());
  const order = ordered().filter((f) => paths.has(f));
  const relevant = order.filter((f) => priority(f.path, $("task").value) >= 10);
  setGroup(relevant.length ? relevant : order.slice(0, 40), true, null, true);
};
$("task").oninput = () => {
  if (ranked) render();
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
    pack([], data.limit, data.extra);
    $("limit").value = data.limit;
    $("ignore").value = data.extra;
    ranked = false;
    await setGroup(
      files.filter((f) => wanted.has(f.path)),
      true,
      null,
      true,
    );
    for (const f of files) if (f.checked) wanted.delete(f.path);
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
