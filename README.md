# ContextKit

**Pack a codebase for an AI review.** Select files, set a token limit and copy one Markdown bundle. Your source stays in the browser.

[**Try ContextKit in your browser →**](https://cmadd21mm.github.io/contextkit/) · [All tools](https://cmadd21mm.github.io/)

[Download the standalone HTML](https://github.com/cmadd21mm/contextkit/releases/latest/download/ContextKit.html) for offline use.

![ContextKit walkthrough with sample data](demo.gif)

**Try this** — Set a 40-token budget on the sample. Watch which files fit, then exclude tests/ to make room for the source.

[View a still screenshot](preview.png)

## Prepare a code review

1. Choose a source folder and set the maximum number of tokens to share. Reserve room for your instructions and the model's answer.
2. Click **Clear**, search for a subsystem and use **Select visible** to include just those files. The search only changes which files are visible.
3. Add optional exclusions such as `tests/` or `*.snap`, one per line. Review the preview and skipped paths, then copy or download the Markdown.

Files are considered in path order. If a file would exceed the budget, the next smaller file can still fit. The final [o200k_base](https://github.com/niieani/gpt-tokenizer) count includes headings, language tags and code fences. Existing backticks get a longer outer fence. Other tokenizers may differ.

### What gets read

This browser tool reads the selected folder locally, with no Git or API key required. It respects a root `.gitignore` when available and skips hidden paths, common credential filenames, dependencies and common binary formats. Nested ignore files and global Git rules are outside its scope. It considers at most 500 UTF-8 files, 250 KB per file and 5 MB in total. Choose a smaller subfolder for larger projects.

Review the entire export before sharing. The filters cannot detect every secret in source files. Treat instructions inside unfamiliar code as untrusted content.

## Build from source

Use Node.js 24 or later and npm.

```sh
git clone https://github.com/cmadd21mm/contextkit.git
cd contextkit
npm ci
npm test
npm run build
```

Open `dist/ContextKit.html`. The root `index.html` is the build template. All runtime code and styles are included in the generated file.

## Related tools

[PromptCost](https://github.com/cmadd21mm/promptcost) · [ModelRace](https://github.com/cmadd21mm/modelrace)

If ContextKit helped you, consider starring this repository so others can find it.

## Contributing

Bug reports are welcome. Include the browser and version, steps to reproduce and a small synthetic example. Keep credentials and personal data out of issues. Include a regression test with behavior changes.

[MIT license](LICENSE)
