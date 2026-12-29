export function repository(input) {
  const url = new URL(input.trim());
  if (
    url.origin !== "https://github.com" ||
    url.username ||
    url.password ||
    url.hash ||
    url.search ||
    !/^\/[a-z0-9-]+\/[a-z0-9_.-]+\/?$/i.test(url.pathname)
  )
    throw Error("Enter a public github.com owner/repository URL.");
  return url.pathname
    .slice(1)
    .replace(/\/$/, "")
    .replace(/\.git$/, "");
}
export async function publicTree(input, request = fetch) {
  const repo = repository(input);
  async function get(url) {
    const r = await request(url, {
      signal: AbortSignal.timeout(20000),
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
    if (!r.ok)
      throw Error(
        "GitHub returned " +
          r.status +
          ". Check public access or choose a local checkout.",
      );
    return r;
  }
  const root = "https://api.github.com/repos/" + repo;
  const commit = await (await get(root + "/commits/HEAD")).json();
  const sha = commit.sha;
  if (!/^[0-9a-f]{40}$/.test(sha)) throw Error("Invalid GitHub revision");
  const { tree, truncated } = await (
    await get(root + "/git/trees/" + sha + "?recursive=1")
  ).json();
  if (truncated || !Array.isArray(tree))
    throw Error("Incomplete GitHub tree. Choose a local checkout.");
  const entries = tree
    .filter((e) => e.type === "blob" && e.mode !== "120000")
    .map((e) => ({
      path: e.path,
      f: {
        size: e.size,
        async arrayBuffer() {
          const url =
            "https://raw.githubusercontent.com/" +
            repo +
            "/" +
            sha +
            "/" +
            e.path.split("/").map(encodeURIComponent).join("/");
          const response = await get(url);
          const bytes = await response.arrayBuffer();
          if (bytes.byteLength !== e.size) throw Error("Unexpected file size");
          return bytes;
        },
      },
    }));
  return { entries, label: repo + " @ " + sha.slice(0, 8) };
}
