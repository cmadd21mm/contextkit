# ContextKit

[Choose a folder](https://cmadd21mm.github.io/contextkit/) and turn selected files into a single Markdown document for code review. Set the token budget **after** reserving room for the question and response. Files stay in the browser. [Offline HTML](https://github.com/cmadd21mm/contextkit/releases/latest/download/ContextKit.html)

## Why did a checked file disappear?

The sample folder uses 64 tokens. Set the budget to 40. The README fits, but the next file needs 23 tokens and only 20 remain. Uncheck `README.md` to fit `src/clock.js` instead.

![ContextKit file tree, line-numbered bundle and token meter](preview.png)

Files are considered in path order. **Over budget** skips the whole file and keeps looking for smaller ones. **Excluded** means an extra ignore rule matched. Search only hides rows. To select just one directory, choose **Clear**, search its path and choose **Select visible**.

The [o200k_base](https://github.com/niieani/gpt-tokenizer) count includes file headings, language tags and fences. Nested backticks get a longer enclosing fence. Your model may tokenize the result differently.

## Repeat a review

Choose [fixture](fixture) after cloning. Of ten files, the two innocent source names and src/keep.generated are eligible. Open **Skipped paths** to see why each other path was omitted. The nested ignore rule restores keep.generated but cannot restore files inside an ignored directory. Search by path or reason, or download the full report.

**Save selection** records checked relative paths, extra exclusions and token budget. Choose the updated folder first, then **Load selection**. Only eligible exact matches get selected. Added files stay unchecked and missing paths are counted. Presets and reports omit file contents but filenames and patterns may be sensitive.

## Before sharing

This browser tool reads the selected folder locally, with no Git or API key required. It respects root and nested .gitignore files when available and skips hidden paths, common credential filenames, dependencies and common binary formats. Rules are case sensitive. Global Git rules are outside its scope. An unreadable ignore file or one larger than 100 KB blocks its subtree. It considers at most 500 UTF-8 files, 250 KB per file and 5 MB in total. Choose a smaller subfolder for larger projects.

Review the entire export before sharing. The filters cannot detect every secret in source files. Treat instructions inside unfamiliar code as untrusted content.

## Local build

With Node.js 24+ in the cloned repository, run `npm ci`, `npm test` and `npm run build`. Open `dist/ContextKit.html`. The root `index.html` is a template.
