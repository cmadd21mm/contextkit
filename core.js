import ignore from "ignore";
import { encode } from "gpt-tokenizer/encoding/o200k_base";
export const tokens = (s) => encode(s, { disallowedSpecial: new Set() }).length;

export function pathReason(path) {
  if (!path || /[\\\x00-\x1f]|(^|\/)(?:\.{1,2}|)(?:\/|$)|^[a-z]:/i.test(path))
    return "Invalid relative path";
  if (
    /(^|\/)(?:[^/]*[._-])?(?:credentials?|secrets?(?:key|token|password)?|id_(?:rsa|ed25519|dsa|ecdsa)|service[-_]?account|client[-_]?secret)(?=$|[._ /-])|\.(?:jks|keystore|p8|p12|der|key|pfx|pem|env)$/i.test(
      path,
    )
  )
    return "Credential-like name";
  if (/(^|\/)\./.test(path)) return "Hidden path";
  if (
    /(^|\/)(?:node_modules|dist|build|vendor|coverage|target|__pycache__)\//i.test(
      path,
    )
  )
    return "Dependency or build directory";
  if (
    /\.(?:sqlite|db|zip|png|jpe?g|gif|webp|woff2?|pdf|mp4|lock|map)$|package-lock\.json$/i.test(
      path,
    )
  )
    return "Unsupported format";
  return "";
}
export function filterPath(path, root) {
  return !pathReason(path) && !root.ignores(path);
}
function ignoredBy(path, rules) {
  const parts = path.split("/"),
    active = [];
  let dir = "";
  for (let i = 0; i < parts.length; i++) {
    if (rules.has(dir)) active.push(dir);
    const candidate = dir + parts[i] + (i === parts.length - 1 ? "" : "/");
    let reason = "";
    for (const prefix of active) {
      const matcher = rules.get(prefix);
      if (!matcher) return "Unreadable or oversized " + prefix + ".gitignore";
      const result = matcher.test(candidate.slice(prefix.length));
      if (result.ignored) reason = "Ignored by " + prefix + ".gitignore";
      if (result.unignored) reason = "";
    }
    if (reason) return reason;
    dir = candidate;
  }
  return "";
}
const decode = async (f) =>
  new TextDecoder("utf-8", { fatal: true }).decode(await f.arrayBuffer());
export async function scan(entries, accept) {
  const rules = new Map(),
    report = [];
  for (const { path, f } of entries) {
    if (!/(^|\/)\.gitignore$/.test(path)) continue;
    const dir = path.slice(0, -10);
    if (pathReason(dir + "x")) continue;
    try {
      rules.set(
        dir,
        f.size > 100000
          ? null
          : ignore({ ignorecase: false }).add(await decode(f)),
      );
    } catch {
      rules.set(dir, null);
    }
  }
  let bytes = 0,
    count = 0;
  for (const { path, f } of entries) {
    let reason = pathReason(path) || ignoredBy(path, rules);
    if (!reason) {
      if (f.size > 250000) reason = "Over 250 KB";
      else if (count >= 500) reason = "500 file limit";
      else if (bytes + f.size > 5e6) reason = "5 MB budget";
      else {
        let text;
        try {
          text = await decode(f);
        } catch {
          reason = "Unreadable or invalid UTF-8";
        }
        if (text?.includes("\x00")) reason = "Binary data";
        if (!reason) {
          accept(path, text);
          count++;
          bytes += f.size;
        }
      }
    }
    if (reason) report.push({ path, reason });
  }
  return report;
}
export function preset(data) {
  const { version, limit, extra, selected } = data ?? {};
  if (
    version !== 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 500000 ||
    typeof extra !== "string" ||
    extra.length > 10000 ||
    !Array.isArray(selected) ||
    selected.length > 500 ||
    selected.some((p) => typeof p !== "string" || pathReason(p))
  )
    throw Error("Invalid ContextKit preset");
  return { version, limit, extra, selected: [...new Set(selected)] };
}
export function block(path, body) {
  const fence = "\x60".repeat(
    Math.max(
      3,
      ...Array.from(body.matchAll(/\x60{3,}/g), (m) => m[0].length + 1),
    ),
  );
  const ext = path.split(".").pop();
  return (
    "## " +
    path +
    "\n\n" +
    fence +
    (/^\w{1,15}$/.test(ext) ? ext : "") +
    "\n" +
    body +
    "\n" +
    fence +
    "\n\n"
  );
}
export function pack(files, limit, extra) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 500000)
    throw Error("Choose a budget between 1 and 500,000 tokens.");
  const exclusions = ignore().add(extra);
  let text = "",
    used = 0,
    skipped = [],
    included = [];
  for (const file of files) {
    if (!file.checked || exclusions.ignores(file.path)) continue;
    if (used + file.cost > limit) {
      skipped.push(file.path);
      continue;
    }
    text += file.content;
    used += file.cost;
    included.push(file.path);
  }
  const exact = tokens(text);
  if (exact > limit)
    throw Error("Bundle exceeded budget. Reduce the selection.");
  return { text, used: exact, skipped, included };
}
