import ignore from "ignore";
import { encode } from "gpt-tokenizer/encoding/o200k_base";
export const tokens = (s) => encode(s, { disallowedSpecial: new Set() }).length;
export function filterPath(path, root) {
  return (
    !/(^|\/)(?:\.|node_modules\/|dist\/|build\/|vendor\/|coverage\/|target\/|__pycache__\/|credentials|secrets?|id_(?:rsa|ed25519|dsa|ecdsa)|service[-_]?account|client[-_]?secret|[^/]*[._-](?:credentials|secrets?)[._-])|\.(?:jks|keystore|p8|p12|der|key|pfx|pem|env|sqlite|db|zip|png|jpe?g|gif|webp|woff2?|pdf|mp4|lock|map)$|package-lock\.json$|[\r\n]/i.test(
      path,
    ) && !root.ignores(path)
  );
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
