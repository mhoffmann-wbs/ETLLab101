# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ETLLab101 is an interactive, bilingual (EN/DE) web app that teaches ETL pipelines. It is a sister app of
`../SQLLab101` and `../StatLab101` and copies their stack, conventions and module pattern. It has two parts:

- **Modules**: one small interactive piece per concept (extract, transform, load, quality, operations).
- **Pipeline Explorer** (`/[lang]/explorer`): modelled on RAG Explorer (`../GenAI_playground`). You build the full
  pipeline from pieces, run it over several "days" while the sources change, and see the effects in the target
  tables end to end.

The domain is the NFL Wikipedia pipeline (32 teams → `teams`, `conferences`, `personnel`, `championships`). It comes
from `notebook_example.ipynb`. **The notebook is gitignored on purpose and must never be committed**: it is a
working example that the user moves elsewhere. Its fixed extraction functions are copied verbatim into
`scripts/etl_reference.py`, the ground truth for the TS engine. Wikipedia content is used from saved snapshots (CC
BY-SA, credited in the layout footer and in a comment in each file). The snapshots come from the Wayback Machine, not
the Wikipedia API: the API renders old revisions with today's templates, which hides real label and markup drift.
The API responses for chapter 2 (`scripts/snapshot_api.py`) are the stored wikitext of the exact revisions the HTML snapshots show, which the API returns unchanged. Snapshots are real data: don't edit them by hand. Synthetic failures (403, timeouts) belong in the `World`. The app is deployed as a static site to GitHub Pages.

- `PLAN.md` holds the agreed decisions, the target architecture, the chapter list and the phased roadmap. **Check it
  for the current phase before starting work, and tick off items when they're done.** For any shared piece (shell,
  ui, viz, sql engines, editor, python panel, scripts), SQLLab101 and StatLab101 are the reference. Copy it from
  there and adapt it; don't reinvent it.

Content rules: the text addresses the reader as "you"/"du" and never names a target audience (no "students",
"bootcamp" etc.). Every module ships with both `en` and `de` content. Identifiers, SQL and data stay English in both
languages. Module text structure: short intuition → interactive visual → Python panel and/or SQL panel →
`<TryThis>` tasks → short takeaway. Ship a module with **one** example first, and put further example ideas in the
"Additional examples" backlog in PLAN.md.

## Commands

```bash
npm run dev                     # dev server
npm run check                   # svelte-check (types)
npm run lint                    # prettier --check + eslint; `npm run format` fixes formatting
npm test                        # vitest, all tests once
npx vitest run src/lib/sql/engines/engines.test.ts -t "upsert"   # single file / single test
BASE_PATH=/ETLLab101 npm run build && BASE_PATH=/ETLLab101 npx vite preview   # build as served on GitHub Pages
```

Python (snapshots and fixtures only, never needed to build the app):

```bash
python3 -m venv .venv && .venv/bin/pip install -r scripts/requirements.txt   # once
.venv/bin/python scripts/snapshot_wiki.py [day …]   # historical pages → static/snapshots/ (raw cache in .cache/)
.venv/bin/python scripts/gen_fixtures.py            # reference extractors on every snapshot → src/lib/etl/__fixtures__/python.json
.venv/bin/python scripts/snapshot_api.py            # API wikitext per snapshot revision + Category:NFL teams → static/snapshots/…/api/
```

CI (`.github/workflows/deploy.yml`, identical to the siblings') runs check, lint, test and build. On `main` it then
deploys `build/` to Pages.

## SvelteKit 3 specifics (differ from older docs and training data)

- Kit config lives in `vite.config.ts` inside `sveltekit({...})`. There is no `svelte.config.js`.
- The lib alias is `#lib` (Node subpath import, set in package.json), **not** `$lib`. Imports of `.ts` files need the
  extension: `import { t } from '#lib/i18n/index.ts'`. `.svelte` imports already have one.
- Param matchers are defined in one file, `src/params.ts`, via `defineParams` from `@sveltejs/kit/params`.
- `base` is gone from `$app/paths`. Use the helpers in `src/lib/paths.ts` (`homeHref`, `chapterHref`, `moduleHref`,
  `explorerHref`, `switchLangHref`). They add the base path and the trailing slash (`trailingSlash = 'always'`).
  A new top-level route also needs a branch in `switchLangHref`.
- Every page is prerendered. Code that touches browser APIs (`localStorage`, `Worker`, `DOMParser`, WASM engines,
  `requestAnimationFrame`) must run in `$effect`/`onMount` or event handlers, never at component top level.
- mdsvex: a bare `<` or `>` in markdown prose breaks the compile; write `&lt;` / `&gt;`. Bare braces are Svelte
  expressions, so code (SQL, Python, HTML) inside content goes in JS strings (`String.raw`) passed as props.

## Architecture

- **Shell (from SQLLab101)**: routes `[lang=lang]/` → home, `[chapter]/`, `[chapter]/[module]/`, `explorer/`; the
  root `/` redirects by browser language. `lib/modules/registry.ts` discovers modules via `import.meta.glob`, so
  adding a module never touches routes. Chapters (numbered from 0) are fixed in `chapters.ts`. Shared UI strings go
  in `src/lib/i18n/{en,de}.ts`, which must have the same keys (`satisfies` enforces it). `ui/ChapterArt.svelte`
  still borrows SQLLab pictures through a `BORROWED` map until each chapter gets its own art.
- **Modules**: a folder `src/lib/modules/<chapter>/<slug>/` with `meta.ts`, `content.{en,de}.md`, a module-local
  `Lesson.svelte` (own state, local `{en,de}` strings), optional `python.ts` (`(params) => string`, rendered with
  `<PythonPanel>`) and `Art.svelte` (tile art built from `ui/art.css`). `registry.test.ts` checks content in both
  languages. `extract-web/table-grid` is the reference module to copy (it adds `example.ts` and a test that pins the claims its text makes).
- **`src/lib/sql/`** (from SQLLab101, minus the teaching engine): a common `Engine` interface over PGlite and sql.js
  in one Web Worker (`engines/engine.worker.ts`, started by `client.ts`). There is one engine per dialect and named
  database (`DbName`: `lessons`, `explorer`, `bench`, `scratch`), so changes never leak between them. Every database starts
  from `dataset/index.ts`: the **empty** NFL target schema, which the pipeline fills. SQL errors come back as
  `ok: false`, never thrown. Without BEGIN each statement commits on its own; outcomes report `transaction`.
  `dialects/features.ts` holds the dialect notes relevant to loading data (upsert, autoId, RETURNING, type checks,
  FK checks, transactions). Each claim is verified on both engines in `engines/engines.test.ts`, so add a check when
  you add a note. MySQL has no engine: it shows the `mysql` text and runs the PostgreSQL text. The dialect is one
  global store (`sql/dialect.svelte.ts`) switched by `ui/DialectSwitch` in the header.
- **`src/lib/editor/`**: `SqlPanel` (`<SqlPanel snippet={…} db=… fresh />`) is the one place where SQL gets run;
  `ResultGrid` renders one result set. CodeMirror is imported dynamically on mount.
- **`src/lib/python/`** (from StatLab101): `PythonPanel` + one shared Pyodide worker (created on the first Run
  click, Pyodide from the jsDelivr CDN, packages loaded from the snippet's imports). Snippets must also run in a
  normal Python install (pandas, beautifulsoup4, requests); `requests` is shimmed in the worker (see below).
- **`src/lib/etl/`** (pure TS, UI-free): `types.ts` is the contract (`PipelineConfig`, `Trace`, `Db`);
  `config.ts` has `NOTEBOOK` (reproduces `__fixtures__/python.json` exactly; `extract/extract.test.ts` checks every
  team on every day) and `ROBUST`. `runPipeline(config, day, ctx) → Trace` has one stage record per stage
  (`fetch, extract, transform, validate, load, report`), `skipped` when off or nothing to do; log entries are codes +
  params, worded by the UI. `runTimeline` resets the db and runs day after day. `sources/world.ts` serves the
  snapshots per day; synthetic failures are `WorldEvent`s. `html/dom.ts` emulates BeautifulSoup on the DOM (`get_text`
  glued vs spaced, `.string`, Python whitespace), so keep new extractors on those helpers. `load/sql.ts` writes the
  SQL per dialect (literals, child rows via `INSERT … SELECT`). `browser.ts` is the browser glue (DOMParser,
  snapshots via `asset()`, the `explorer` db); tests use `testing.ts` (jsdom, files from disk). Lessons that show a real page load it with
  `snapshotPage(day, url)` (both files have it) inside `$effect`. The Explorer UI only
  renders traces and never re-implements stage logic.
- **`src/lib/explorer/`** (the Explorer, page in `routes/[lang=lang]/explorer/`): pure `layout.ts` (canvas geometry
  from the config), `summary.ts` (readouts from a trace), `presets.ts` (config + World events + EN/DE story; every
  claim pinned on both engines in `presets.test.ts`; presets are `REFERENCE` with one thing changed), `captions.ts`
  (the step player's narration), `compare.ts` (per-team diff of two runs' tables; the scoreboard's score),
  `text.ts` (all wording, `de: Text` typed against `en`; a new log code in the engine needs a line here,
  `text.test.ts` checks it). `session.svelte.ts` holds the state and runs the days; `bench.svelte.ts` runs A/B
  compare and the scoreboard on the `bench` database so the canvas tables stay untouched. The components only
  render state.
- **Python `requests` shim** (`python/requestsShim.ts`): in Pyodide, `requests` serves the snapshots of
  `<PythonPanel day=…>` (default: latest), with 403 for the default User-Agent, like the real site. API URLs (`/w/api.php`) are answered from the saved API responses (`prop=revisions`
  by title, that day's revision; `list=categorymembers` with `continue`); `etl/sources/wikiApi.ts` is the TS twin
  for lessons (`wikiApi(day, params)` in `browser.ts` and `testing.ts`), and `wikiApi.test.ts` checks both answer the
  same. Tests run a snippet
  the same way in `.venv` with `runSnippet(code, day)` from `python/testing.ts` (guard with `hasVenvPython()`), so a
  module test can pin what its Python panel prints.
- **Theme**: CSS tokens in `src/app.css` (light/dark). Never use raw hex in components; text uses text tokens
  (`--ink`, `--ink-2`, …).

## Verifying UI changes

Run `npm run dev` (or build + `vite preview`), then use the headless-Chrome helpers. **Restart `vite preview` after
every rebuild**: it indexes `build/` at startup, so new hashed files 404 and pages render unstyled.

- `node scripts/screenshot.mjs <url> <out.png> "<js>" [waitMs]`: runs JS in the page (inside an async function; it
  must `return` a value), saves a screenshot and prints the return value and console messages. Env: `W`/`H` window
  size, `HOVER=x,y`, `CDP_PORT` when running several at once.
- `find build/en build/de -name index.html | sed -e 's#build##' -e 's#index.html##' | xargs node scripts/a11y-audit.mjs http://localhost:4173/ETLLab101 dark`
  (with a `BASE_PATH=/ETLLab101` build in `vite preview`): axe-core audit of all pages. Run it for `light` and
  `dark` and keep it at zero violations.

Check both languages, both themes, a narrow width (`W=500`) and every dialect. `/dev/sql` (dev server only) is a test
bench for the SQL panel.

## Subagents

Prefer cheaper models for delegated work: Sonnet for implementing a module that follows an existing sibling and for
EN/DE content; Haiku for boilerplate and consistency checks (i18n keys, links). Keep the design of the ETL engine,
the Trace/config contract and the Explorer, and any review of SQL/pandas correctness, in the main session.

## Git

Commit after each finished step (a phase item or a module), once `check`, `lint` and `test` pass. Never add
`notebook_example.ipynb` (it is in `.gitignore`; don't force-add it).
