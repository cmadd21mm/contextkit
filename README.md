# ContextKit

[Choose a folder](https://cmadd21mm.github.io/contextkit/) and turn selected files into a single Markdown document for code review. Set the token budget **after** reserving room for the question and response. Files stay in the browser. [Offline HTML](https://github.com/cmadd21mm/contextkit/releases/latest/download/ContextKit.html)

## Try a public repository

Expand **Open a public GitHub repository** and read the suggested [ModelRace](https://github.com/cmadd21mm/modelrace) tree. Enter benchmark as a task keyword, press **Suggest** and set a 16,000 token budget. Inspect the implementation and tests before copying. GitHub receives requests for the current default revision, tree, ignore files and selected content. No authentication is used. Rate limits can prevent downloads. Submodules and symlinks are skipped. For private code choose a local folder.

On [ModelRace revision 9e7c8ce](https://github.com/cmadd21mm/modelrace/tree/9e7c8ce), the CLI packed 16 files into 12,065 tokens under a 16,000-token cap. See the [actual packing manifest](modelrace-16k.json). The benchmark keyword narrowed the browser selection to two files.

## Use a local Git checkout

Run npm ci in ContextKit first. On macOS or Linux, run the following from this checkout.

~~~sh
node cli.js ../my-repo 16000 --changed > review.md
~~~

The companion reads tracked working files changed since HEAD, including staged and unstaged changes. It omits deleted and untracked paths. Omit --changed for all tracked files. Check stderr for the manifest and skipped paths. Keep the output outside the input repository.

## Why did a checked file disappear?

The sample folder uses 64 tokens. Set the budget to 40. The README fits, but the next file needs 23 tokens and only 20 remain. Uncheck `README.md` to fit `src/clock.js` instead.

![ContextKit file tree, line-numbered bundle and token meter](preview.png)

Manual selections use path order. Suggest replaces the selection with path keyword matches, or up to 40 visible candidates prioritized by source and test paths. In suggested mode higher matches and smaller files within each rank pack first. Saved selections store membership only. **Over budget** skips the whole file and keeps looking for smaller ones. **Excluded** means an extra ignore rule matched. Search only hides rows. To select just one directory, choose **Clear**, search its path and choose **Select visible**.

The [o200k_base](https://github.com/niieani/gpt-tokenizer) count includes file headings, language tags and fences. Nested backticks get a longer enclosing fence. Your model may tokenize the result differently.

## Repeat a review

Choose [fixture](fixture) after cloning. Of ten files, the two innocent source names and src/keep.generated are eligible. Open **Skipped paths** to see why each other path was omitted. The nested ignore rule restores keep.generated but cannot restore files inside an ignored directory. Search by path or reason, or download the full report.

**Save selection** records checked relative paths, extra exclusions and token budget. Choose the updated folder first, then **Load selection**. Only eligible exact matches get selected. Added files stay unchecked and missing paths are counted. Presets and reports omit file contents but filenames and patterns may be sensitive.

## Before sharing

This browser tool reads the selected folder locally, with no Git or API key required. It respects root and nested .gitignore files when available and skips hidden paths, common credential filenames, dependencies and common binary formats. Rules are case sensitive. Global Git rules are outside its scope. An unreadable ignore file or one larger than 100 KB blocks its subtree. Selection is capped at 500 UTF-8 files, 250 KB per file and 5 MB total. Larger folders open with all eligible paths indexed and nothing selected. Search to reach paths beyond the first 1,500 displayed. Clear unused files to free capacity. The CLI prioritizes source when reading up to the selection cap.

Review the entire export before sharing. The filters cannot detect every secret in source files. Treat instructions inside unfamiliar code as untrusted content.

## Local build

With Node.js 24+ in the cloned repository, run `npm ci`, `npm test` and `npm run build`. Open `dist/ContextKit.html`. The root `index.html` is a template.
