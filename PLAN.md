# ETLLab101 – Implementation Plan

## Decisions

| Topic       | Decision                                                                                                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Framework   | SvelteKit 3 + adapter-static, mdsvex, d3 for scales only. The shell is copied from SQLLab101                                                                                                                             |
| Routing     | Prerendered `/{lang}/{chapter}/{module}`, `/{lang}/explorer/`                                                                                                                                                            |
| Languages   | EN/DE. Identifiers, SQL and data stay English. The text never names a target audience                                                                                                                                    |
| Execution   | Real engines + bundled snapshots: a pure-TS ETL engine for the visuals, real PGlite/SQLite for Load, and a Pyodide Python panel (from StatLab101) that mirrors each step                                                 |
| Data        | NFL from saved Wikipedia HTML snapshots (CC BY-SA, credited in the footer). Real historical revisions; only failure events (403, timeout) are synthetic and marked as such                                               |
| Dialects    | SQLLab's dialect switch: PostgreSQL (PGlite) and SQLite run in a Worker, MySQL is notes mode. Upsert syntax (`ON CONFLICT` vs `ON DUPLICATE KEY … AS new`) is a teaching point                                           |
| Explorer    | RAG Explorer's ideas in Svelte: a canvas with "+" adders and ✕, an inspector, a timeline of runs (Day 1…N), presets with "what to notice", A/B compare, a setups × presets scoreboard, a step player. No graded missions |
| Module text | Intuition → interactive visual → Python and/or SQL panel → TryThis → takeaway                                                                                                                                            |
| Notebook    | `notebook_example.ipynb` is fixed and extended in place, gitignored, never committed (the user moves it)                                                                                                                 |
| Tests       | Vitest: engine claims on both SQL engines, the TS ETL engine against fixtures from the fixed Python functions, preset stories, registry EN/DE coverage                                                                   |
| Deploy      | GitHub Actions → Pages (`deploy.yml` identical to the siblings')                                                                                                                                                         |

Assumptions (change them if you like): repo name `ETLLab101` on GitHub Pages under `/ETLLab101`; `/` redirects by
browser language; light/dark theme follows the OS with a toggle; PostgreSQL is the default dialect.

## Notebook findings (verified live on 2026-12-16)

1. Every request gets 403: Wikipedia blocks the default `python-requests` User-Agent. → A shared `requests.Session` with a descriptive UA, a timeout, a polite delay and retries.
2. `established_year` is always None: the infobox label is "Founded" now, not "Established". → An alias list.
3. `owner` is always None: the label is "Owner"/"Owners", not "Owner(s)". → An alias list.
4. Patriots `league_championships = 62001`: `get_text(strip=True)` glues "6" to "(2001…". → `get_text(' ', strip=True)` + an anchored regex.
5. Washington `colors = None`: the parsing path misses plain-text cells. → The td text without `<sup>`.
6. `NameError: teams_to_push_df` in the Task 3.1 solution. → Push `static_teams_df`.
7. Smaller fixes:
   - Task 2.4's description names the wrong signature.
   - `VALUES(col)` in `ON DUPLICATE KEY UPDATE` is deprecated → use a row alias.
   - bs4 `text=` → `string=`.
   - A missing caption crashes before the None check.
   - `pymysql` is a missing requirement.

## Architecture (target)

- **Shell** (done, from SQLLab101): routes, `paths.ts`, i18n, `ui/`, viz basics, the registry,
  `sql/engines` (named databases `lessons` / `explorer` / `scratch`, empty NFL schema from `sql/dataset`),
  `sql/dialects` (load-related notes only), `editor/`, `python/` (from StatLab101), `scripts/`, `deploy.yml`.
- **`src/lib/etl/`**: pure TS, no UI.
  - `sources/`: snapshot index; `World` per day (`fetch(url) → { status, html }`, also 403/429/timeout).
  - `html/`: parsing via `DOMParser` in the browser and `jsdom` in tests; grid reconstruction (rowspan/colspan);
    infobox label→value; text-extraction modes (glued vs separated).
  - `transform/`: cleaners (footnotes), coercion, label/name aliases, normalise to the four tables, dedupe.
  - `validate/`: rules → pass / quarantine / fail.
  - `load/`: SQL generation per dialect and strategy (replace / append / upsert / SCD2, with or without a
    transaction), run on the real engine.
  - `pipeline.ts`: `runPipeline(config, day, db) → Trace` (one stage record per stage, `skipped` when off);
    `runTimeline(config, days)` → traces + table states after each day.
  - `presets.ts`, `setups.ts`: scenarios and named configs, as in RAG Explorer.
- **Fixtures invariant**: `scripts/gen_fixtures.py` runs the fixed notebook functions (bs4/pandas) on every snapshot
  → `src/lib/etl/__fixtures__/python.json`. The TS extractors/transforms must match it.
- **Snapshots**: `scripts/snapshot_wiki.py` fetches Wayback Machine captures of the pages as they were on 5 days
  (2019–2026) and trims each page to the teams table + infoboxes → `static/snapshots/<day>/…` (see Phase 2 for why
  not the Wikipedia API, and for the drift the days show).
- **Pyodide `requests` shim**: the worker installs a fake `requests` module that maps Wikipedia URLs to snapshot
  files, so snippets keep realistic code. The panel note says it reads snapshots.
- **Explorer UI** (`routes/[lang]/explorer/`, `lib/explorer/`):
  - **Canvas**: lanes sources → extract → transform → validate → load → tables; `buildLayout()`; "+" adders and ✕;
    SVG `animateMotion`.
  - **Timeline bar**: Day 1…N, "run next day" / "run all", row-count sparklines.
  - **Inspector**: playground + explanation + links to modules.
  - **Target tables**: SqlPanel on the `explorer` db.
  - **Presets**: "the 403 wall", "62001", "run it twice", "coach carousel" (SCD2), "the rename", "label drift",
    "partial failure", "the silent zero" (2022: "League championships (6)" → 0), "markup drift" (2019: no `infobox-header` → all None).
  - **A/B compare**, **scoreboard**, **step player** with captions.

## Chapters

0. **Pipelines 101**: what ETL is, extract/transform/load as functions, ETL vs ELT, batch vs streaming, idempotency teaser
1. **Extract: the web**: HTTP requests & status codes (403/User-Agent, 429, timeouts), polite scraping (robots, rate limits, licence), HTML/DOM & selectors, ⭐ table grids with rowspan/colspan (an interactive grid builder, the reference module), infobox label→value parsing, text-extraction pitfalls (the 62001 bug)
2. **Extract: other sources**: Wikipedia API vs scraping, JSON & flattening nested data, pagination, CSV & encodings
3. **Transform: cleaning**: regex cleaning (footnotes), type coercion ("1959; 67 years ago"), NULLs & defaults, name normalisation (Redskins → Football Team → Commanders)
4. **Transform: shaping**: normalising into tables, natural vs surrogate keys, merges & lost rows (inner-merge drop), dedupe
5. **Load**: schema & FK load order, full refresh vs append vs upsert, SCD Type 2 history (personnel), transactions & partial failure, row-by-row vs bulk
6. **Data quality**: validation rules/contracts, schema drift detection, quarantine (dead-letter), reconciliation counts
7. **Running pipelines**: incremental loads & change detection (hashes/watermarks), retries & backoff, run logs/observability, DAGs & scheduling, testing pipelines with fixtures/snapshots

## Phases

### Phase 0 – Setup ✅ (2026-12-16)

- [x] git init; `.gitignore` incl. `notebook_example.ipynb`
- [x] Copy the SQLLab101 shell. Leave out `teach/`, missions, sandbox, the bookshop dataset, StepPlayer, TableView and SchemaDiagram. Add `python/` from StatLab101 (+ highlight.js)
- [x] Empty NFL target schema as the dataset; trim the dialect notes to load-related ones; rewrite the engine tests on the NFL schema
- [x] i18n, brand, chapters 0–7, Explorer placeholder route, Wikipedia credit in the footer
- [x] CLAUDE.md, PLAN.md; check / lint / test / build green; a11y audit light + dark at zero violations

### Phase 1 – Notebook ✅ (2026-12-16)

- [x] Fix findings 1–7 in place. New: Task 2.0 `fetch_soup` (UA, timeout, retries, polite delay, cache) and shared helpers (`LABEL_ALIASES`, `find_team_infobox`, `cell_text`, `infobox_rows`, `field_for`). Also fixed: NaN → NULL before inserts, `dropna(inplace=True)` (deprecated in pandas 3.1)
- [x] Part 5 "Make it trustworthy": 5.1 `validate_tables`, 5.2 run it twice (`table_counts`), 5.3 `unknown_labels` (drift early warning), a reflection on snapshots vs live sources
- [x] Run end to end against live Wikipedia + MySQL 8.4 (scratch server), from an empty database: no errors, all checks pass, the second run changes no counts. Patriots 6 / 12 / 23, every team has a founding year, owner and colours. (Option A's connection cell fails by design when run before Option B.)

### Phase 2 – Snapshots & fixtures ✅ (2026-12-16)

- [x] `scripts/snapshot_wiki.py` → `static/snapshots/<day>/` + `index.json` (5 days: 2019-09-01, 2020-09-15,
      2022-09-01, 2024-09-01, 2026-12-01; 33 pages each, 2.5 MB). **Source changed from the plan: Wayback Machine
      `id_` captures instead of the Wikipedia API.** `action=parse&oldid=…` renders old wikitext with today's templates,
      so the 2019 Patriots page showed "Founded"/"Owner" instead of the real "Owner(s)"/"Team colors". Each file
      credits its Wikipedia revision (oldid) and capture time. The teams table is found by content, the infoboxes are
      kept whole; images, scripts and styles are removed
- [x] `scripts/gen_fixtures.py` runs the notebook's functions (copied verbatim to `scripts/etl_reference.py`) on every
      snapshot → `src/lib/etl/__fixtures__/python.json`; `.venv` setup in CLAUDE.md; `snapshots.test.ts` checks the
      index

**What the real snapshots show** (the reference code's results per day; ideas for presets and modules):

| Day        | Teams table (notebook)                                                             | Team infoboxes (notebook)                                                                                                         |
| ---------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 2019, 2020 | No caption, conference as a `colspan=8` row, "Club" column → **not found, 0 rows** | No `infobox-header` class yet → `find_team_infobox` finds nothing → **all fields None for all 32 teams**, no crash                |
| 2022, 2024 | 2024: caption "National Football League **clubs**" → regex misses it, **0 rows**   | Found, but "League championships **(6)**" (no colon) → **0 instead of 6** (the section exists, so a miss becomes 0); no "Founded" |
| 2026       | Caption "…teams" + Conference column → 32 rows                                     | Everything filled: Patriots 6 / 12 / 23                                                                                           |

Also real: Oakland → Las Vegas Raiders (2020), Redskins → Washington Football Team (2020) → Commanders (2022);
head coaches change every day (Patriots: Belichick → Mayo → Vrabel). One capture is 48 days off its day (Jaguars,
2020).

### Phase 3 – ETL engine core ✅ (2026-12-16)

- [x] `src/lib/etl/` sources, html, transform, validate, load, pipeline + tests against the Python fixtures.
      `config.NOTEBOOK` reproduces `python.json` on all 5 days (every team, every field); `config.ROBUST` loads
      32 teams on every day. Stages: `fetch` (simulated HTTP on a clock: UA/403, retries, backoff, timeout/hang,
      polite delay, cache) → `extract` (the notebook's functions; knobs: table finder, column map, name cleaning,
      infobox finder, label sets `LABEL_ALIASES`/`LABELS_TODAY`, glued/spaced text, championship pattern,
      missing-as-zero) → `transform` → `validate` (the notebook's rules; off/warn/quarantine/stop per rule) →
      `load` (replace/append/upsert, personnel append/changes/latest, key by name/franchise, transaction; SQL per
      dialect, MySQL shown and PostgreSQL run) → `report` (counts before/after). Log entries are codes + params
      for i18n. `runTimeline` resets the db and returns each day's trace + all four tables. Synthetic World events:
      429/5xx, timeout, db-drop. Tests parse with jsdom (spec parser like the browser), not linkedom.
      `etl/browser.ts` wires DOMParser, the snapshots (`asset()`) and the `explorer` db; checked in the dev server
      on all three dialects
- [x] The Pyodide `requests` shim (`python/requestsShim.ts`): Wikipedia URLs → the snapshots of a day
      (`<PythonPanel day=…>`, default latest), 403 for the default User-Agent, 404 for unknown pages,
      `Session`, `raise_for_status`, `requests.exceptions`. Tested in CPython (`requestsShim.test.ts`)

### Phase 4 – Chapters 0–2 ✅ (2026-12-16)

- [x] ⭐ `extract-web/table-grid`, **the reference module to copy** (2026-12-16): `meta.ts`, `content.{en,de}.md`,
      `Lesson.svelte` (own state, local `{en,de}` strings, PythonPanel driven by its settings), `example.ts` (real
      rows from a snapshot, credited), `python.ts`, `Art.svelte`, `table-grid.test.ts` (pins the claims the text
      makes). The grid uses the engine's `placeCells` (pure, so the page prerenders; `buildGrid` is now a DOM adapter
      over it). `handleUnseenRoutes` and the registry `skipIf`s are gone
- [x] Chapter 1 complete (2026-12-16): `http-requests` (the pipeline's `Fetcher` on a one-URL World: UA/403,
      429, Retry-After, 503, timeout vs hang), `polite-scraping` (97 vs 33 requests, polite delay, the rules),
      `html-selectors` (caption vs header selectors over the 5 days: 1/5, 2/5, 5/5), `infobox-labels` (2024 vs
      2026 labels, `LABELS_TODAY` vs `LABEL_ALIASES`, the drift warning), `text-pitfalls` (62001 vs 6). Each test
      pins its text's claims and its Python output (`runSnippet`). `SegmentedControl` now shows its label
- [x] Chapter 0 complete (2026-12-16), four modules ("E/T/L as functions" folded into the first): `what-is-etl`
      (the Patriots through extract → transform → load, SQL in the current dialect), `etl-vs-elt` (raw infobox
      rows of 2024 in `raw_infobox`, the label fix as SQL: 4 of 4 owners NULL before, all filled after),
      `batch-vs-streaming` (the crawl's arrival times: streaming 15 of 32 at 6.2 s, batch 0 until 12.4 s),
      `idempotency` (the real pipeline run again: append fails, replace renumbers ids, upsert with appended
      personnel grows 32 → 64 → 96, upsert + changes is idempotent). German hyphenation is off in table cells
- [x] Chapter 2 complete (2026-12-16), on saved API answers (`snapshot_api.py`, `wikiApi.ts` + the shim):
      `api-vs-scraping` (HTML labels vs wikitext params on 2019/2024/2026; `owner` on 32 of 32 in 2026),
      `json-flatten` (4 AFC East revisions, `json_normalize` with `record_path`/`meta`), `pagination` (7 requests
      at cmlimit 10, 69 members, 32 in ns 0), `csv-encodings` (the Chiefs' en dashes, `E2 80 93` vs `96`, mojibake
      vs `UnicodeDecodeError`). `runSnippet` now runs in a temporary cwd

### Phase 5 – Explorer MVP ✅ (2026-12-16)

- [x] `src/lib/explorer/` (2026-12-16): `layout.ts` (canvas geometry from the config: the lane source → fetch →
      extract → transform → validate → load fanning out to the four tables, a quarantine node when a rule
      quarantines, ✕ and "+" for validate/load), `summary.ts` (node readouts and status from a day's trace),
      `presets.ts`, `text.ts` (EN/DE, every log code worded), `links.ts`, `session.svelte.ts` (runs day after day
      on the `explorer` db through one queue; any config or dialect change starts over; a packet plays along the
      edges, none with reduced motion). Components: `Canvas`, `Timeline` (run next/all, start over, skip; rows per
      table after each day), `Inspector` (settings bound to the config, what the piece did on the day shown, how it
      works, module links), `DayDetail`, `Settings`; the page adds a SqlPanel on the `explorer` db (its "Reset
      database" starts over). Presets, each story pinned on both engines in `presets.test.ts`: "Built for today's
      page" (caption finder: only 2026 loads), "The 403 wall" (no User-Agent: one request a day, retries or not),
      "62001 championships" (glued text: 10 range warnings, loaded anyway; quarantine → 22 rows). a11y: zero
      violations idle and after a run (every inspector view, light/dark, EN/DE); narrow widths scroll the canvas

### Phase 6 – Chapters 3–5 ✅ (2026-12-16)

- [x] Chapter 3 complete (2026-12-16), each module's data derived from the snapshots and pinned (text claims,
      pandas output, SQL on both engines): `footnotes` (owner cells of 2026: `\[\d+\]` removes 0 of 18 markers,
      `[ 8 ]` vs `[8]`, letter notes, trailing spaces, = dropping `<sup>`), `type-coercion` (Founded cells: astype
      error, to_numeric all NaN, first number = day of month for 30, four digits, to_datetime NaT for year-only),
      `missing-values` (league row 2022 vs 2026: the silent zero, NULL vs 0, explicit policy, COUNT/SUM/AVG),
      `renames` (keyed by name 32 → 34 → 35, AFC West with 5 teams; a rename map). Explorer links: transform →
      the four modules, load → renames
- [x] Chapter 4 complete (2026-12-16), data from real pipeline runs over the five days (both engines), the saved
      API and the snapshots: `normalise` (wide table 32 → 160 rows vs personnel 32 → 121; 754 of 1120 cells repeat;
      the wide view is one JOIN away), `keys` (name/URL change with renames, `pageid` stays; `team_id` under replace
      / upsert by name / by franchise: 5 / 3 / 1 values), `merges` (10 of 32 page names carry `*`/`†`: inner 22,
      left 32 with 10 NaN, outer 42; clean first → 32), `dedupe` (personnel appended: all columns 160, without the
      id the rerun 64 → 32, team + people 121)
- [x] Chapter 5 complete (2026-12-16), outcomes pinned on both engines and in pandas/sqlite3: `load-order`
      (children first: ids → FK error, lookup → 0 rows silently; empty children first; ids 3 and 4 after a reload),
      `upsert` (the Patriots row of 2024 meets 2026: unique error / ignore keeps NULL / update keeps id 3 and the
      mascot / replace → FK error or a new id 4 with the mascot lost), `history` (121 change rows as versions with
      LEAD; as-of query; dates are run days), `transactions` (the real pipeline with the connection dropped after N
      of 124 statements: half 2024 / half 2026 vs rolled back; a retry heals both). Explorer links: load → the four
      modules, personnel → history. Row-by-row vs bulk came later (Phase 9)

### Phase 7 – Explorer complete ✅ (2026-12-17)

- [x] All presets (2026-12-17), grouped by stage in the picker. The seven new ones are `REFERENCE` (ROBUST with
      a missing championship category read as 0, so it quarantines nothing and loads every day) with one thing
      changed, each claim pinned on both engines: "Markup drift" (infobox by class: no infobox on 2019 and 2020,
      32 head-coach warnings, championships empty), "Label drift" (today's labels: colors/owner NULL until 2024,
      no warning; 32 new personnel rows on 2026), "The silent zero" (colon only + 0: every league count 0 until
      2024, no warning), "The rename" (keyed by name: 32 → 34 → 35), "Coach carousel" (latest only: 32 rows,
      only Vrabel; changes 121, append 160), "Run it twice" (append: rolled back from day 2, frozen at 2019;
      replace renumbers to 129–160), "Partial failure" (connection drops after 82 of 130 statements on
      2026-12-01, no transaction: AFC personnel only, championships of 2024)
- [x] Step player (2026-12-17): "Step by step" waits on each piece of the canvas with a caption from the
      trace (`captions.ts`, EN/DE, pinned in `captions.test.ts`); the inspector follows; the next day runs after
      the last step
- [x] A/B compare and scoreboard (2026-12-17) on a third database, `bench` (`bench.svelte.ts`, one run at a
      time). `compare.ts` compares the tables per team (personnel as the history of distinct people). Compare:
      A (canvas) vs a setup, both in the scenario's World, per-day rows and every differing value. Scoreboard:
      the reference and every preset (and the canvas pipeline when it is none of them) against the reference,
      per day; a row or cell puts the pipeline on the canvas (a cell also runs it to that day). What it shows
      per preset is pinned in `compare.test.ts`. a11y: zero violations with the player, the scoreboard and a
      compare open (light/dark, EN/DE)

### Phase 8 – Chapters 6–7 & polish ✅ (2026-12-17)

- [x] Chapter 6 complete (2026-12-17), every fact pinned (both engines where SQL runs, pandas via `runSnippet`):
      `rules` (six runs of the reference with one setting changed, five checks on the rows before the load: count,
      not null, allowed values, range, aggregate; row checks pass on 0 rows, only the aggregate sees the silent
      zero; the stadium warning on all 32 teams until 2024), `quarantine` (the glued run of 2026 over empty tables
      or 2024: warn loads 62001, quarantine leaves 22 rows or keeps 2024 values with the Seahawks out of date, stop
      loses the day; dead-letter list and a replay), `schema-drift` (fingerprint of the source: caption, headers,
      infobox class, labels, over the four steps; NULL profile of the reference's output with a threshold),
      `reconciliation` (reference / keyed by name / names not cleaned over five days: pages, teams and
      championships against the source, extra and missing keys, SQL anti-join on the lessons db, pandas outer merge
      with `indicator`). Explorer links: validate and quarantine → the four modules, teams → reconciliation
- [x] Chapter 7 complete (2026-12-17), every fact pinned: `incremental` (full reload vs revision watermark vs
      row hash between the snapshot days: 33 changed pages on every step, the hash writes 56/52/66/75 of 128 rows,
      the Jets' colors change only in case), `run-log` (four weeks of five runs: quiet, slow day with retries,
      partial load, silent zero; five alerts on the log; the log as a SQL table), `dags` (ten tasks with
      dependencies, failures skip what depends on them, measured cost of rerunning all vs only what did not
      succeed, `graphlib`), `backfill` (the run of 2022 failed: skip loses 18 sets of people, a late backfill
      writes 211 older values over the current tables and adds 11 repeated personnel rows, rerunning the last day
      fixes the current tables, a rebuild costs 9 runs; the date guard in Python), `testing` (unit tests on
      hand-written HTML, golden tests on the saved pages, data tests on the 2026 run, against six real bugs; only
      the glued text gets past the saved pages). Retries & backoff are covered by `extract-web/http-requests`
      and mentioned in `dags` (task retries), so they got no module of their own. Explorer links: load →
      incremental, personnel → backfill
- [x] Each chapter's own `ChapterArt` (the `BORROWED` map is gone): a record through E/T/L, a table lifted out of a
      page, three sources into one table, marks removed from a column, a wide table split by its key, staging rows
      upserted, a failing row set aside, runs on a time axis with a retry
- [x] Full a11y audit (light/dark, EN/DE, W=500), deploy (2026-12-17): axe finds no violations on all 90 pages in
      both themes, nor on the lesson pages after a run at W=500; deployed to https://mhoffmann-wbs.github.io/ETLLab101/

### Phase 9 – Bulk loading, Explorer extras, engine options

- [x] `load/bulk` (2026-12-17): row-by-row vs bulk loading, the last gap in chapter 5. The 2026 run's 128 rows go
      into the empty tables with 1, 4, 8 or 32 rows per statement (128/32/16/4 statements; 3.84 s vs 0.12 s of round
      trips at 30 ms) plus the measured time. A CHECK on `championships` with the glued text refuses 10 rows, and
      each takes its statement down: 22/8/0/0 rows get in. New dialect notes `multiRowInsert`, `valuesTable` (an
      all-NULL column is text in PostgreSQL) and `checkConstraint`, pinned on both engines. The Python panel shows
      pandas `to_sql` with `executemany` vs `method='multi'`, which runs in one transaction (one bad row: 0 rows)
- [x] Explorer (2026-12-17): a "Reference" preset (group "Everything fixed", listed last so "today" stays the
      default; SETUPS keep it first and list it once) with its own story: 32 teams with 33 requests every day,
      personnel 32 → 121, warnings only until 2024. Table cells that changed since the day before are outlined, new
      rows get a bar, and an "only rows that changed" filter (`changes.ts`, rows matched by primary key, so a rename
      is a changed name and replace or "latest" shows 32 new and 32 gone). On 2020-09-15: 2 names, 15 colors, 3
      mascots, 17 new personnel rows, pinned on both engines
- [x] Explorer presets for 429, timeout and 404 (2026-12-17), each `REFERENCE` with one thing changed, pinned on
      both engines. "Too many requests" (no retries; synthetic 429 on the first attempt for the four `New_` pages on
      2026-12-01): the upsert writes NULL colors/website over 2024 and an empty personnel row for each, championships
      keeps its numbers (quarantined); one retry gives 37 requests and full tables. "The hang" (no timeout; the Bears
      page never answers on 2022-09-01): the run gives up after 22 requests and 10 min, the day is lost, personnel
      ends at 103 instead of 121; 15 s timeout costs ~16 s. "Columns by position" (group Extract): until 2022 the
      third column is the city, 34 requests answer 404, team count 34 stops the load, empty tables until 2024. The
      404s are the World's (only saved pages exist; live Wikipedia would send the town's page), and the story says so
- [ ] Engine options (design pass first: they change the Trace/config contract and the schema): SCD2 with
      `valid_from`/`valid_to`, a franchise key by `pageid`, bulk inserts in the load. Design (2026-12-17, proposed):
  - [x] **Schema per config** (2026-12-17; `SchemaOptions` `pageId`/`scd2`, both engines pinned in `engines.test.ts`;
        every preset pinned to `{}`). The target schema stays exactly as it is for every existing config, so no lesson,
        pin or `SELECT *` changes. `schemaScript(dialect, options?)` adds columns only for the new options
        (`teams.page_id`, personnel `valid_from`/`valid_to`); `Db.reset(options?)` takes them, and `runTimeline`
        and the Explorer session pass `schemaOptions(config)`. A config change already starts the runs over, so a
        new schema never meets old rows. `compare.ts` skips the bookkeeping columns as it skips `extraction_date`.
  - [x] **Bulk load** (2026-12-17; same tables as row by row for every strategy × personnel mode and every preset
        but the partial failure, both engines; the connection drop counts a statement of n rows as n, so in the
        partial-failure preset it cuts the personnel statement and 2024 personnel/championships stay; log code
        `rows-not-inserted`; `load/bulk` reuses the engine's `valuesFrom`): `LoadConfig.rowsPerStatement: 1 | 32` (default 1, so `DROP_AFTER` and every statement count
        stay). With 32, one multi-row statement per table, built like `load/bulk`'s `planBulk` but for every
        strategy: upsert as `INSERT … VALUES … ON CONFLICT` (teams) and `INSERT … SELECT … FROM (VALUES …) AS v
JOIN teams … WHERE true ON CONFLICT` (children; SQLite needs the `WHERE`), personnel "changes" as one
        `NOT EXISTS` against `v`, "latest" as one `DELETE … WHERE team_id IN (…)`. Renames stay single UPDATEs.
        Trace: `Statement.teams?: string[]` for a statement that covers several teams (`team` stays null);
        the inspector and captions name the table then. New dialect notes only where a claim is new, pinned on
        both engines. Lesson for the Explorer: ~6 statements instead of 130; with the connection drop and no
        transaction, a whole table is lost or kept, never half of one
  - [x] **Franchise key by page id** (2026-12-17; the same tables as the franchise list on every day, row by row
        and in bulk, both engines; the page id travels as `StaticInfo.page_id` rather than `TeamExtract.pageid`;
        unknown titles warn `no-page-id`, no answer `no-page-ids`; the World answers `/w/api.php` from the saved
        API; the rename preset's "try this" mentions it, pinned; no new preset, nothing goes wrong with it off): `keyBy: 'name' | 'franchise' | 'pageid'`. `franchise` keeps the hand-kept
        `FRANCHISES` list; `pageid` asks the source instead: after the teams table, one API request
        (`prop=revisions`, up to 50 titles, the request the saved API answers; the World routes `/w/api.php`
        to `wikiApi`) gives each title its `pageid`, which stays the same through a rename (Raiders 22312,
        Washington 33673 on every day). Schema: `teams.page_id INT UNIQUE`; teams upsert `ON CONFLICT (page_id)`
        and also updates `team_name`; children find `team_id` by `page_id`. Trace: `TeamExtract.pageid`, the
        API request in `FetchDetail.requests` like any other (34 requests a day instead of 33). A title the API
        does not know (`missing`) gets no page id, and its rows are kept out with a log line
  - [ ] **SCD2 on personnel**: `personnel: 'append' | 'changes' | 'latest' | 'scd2'`. Personnel is where history
        matters, and its rows hang off `team_id` without children of their own, so versions break no foreign key
        (SCD2 on `teams` would need a version key the three child tables cannot point at; teams history goes to
        the backlog as a separate history table). Schema with `scd2`: `valid_from`, `valid_to` instead of
        `extraction_date`; per team, an UPDATE closes the open row when a value changed (`valid_to = day`), then
        the new row is inserted with `valid_to` NULL. Point-in-time query: `valid_from <= d AND (valid_to IS
NULL OR valid_to > d)`. With the date guard (`valid_from < day`), a late backfill no longer overwrites
        newer rows (link `operations/backfill`)
  - [ ] Each option: settings in the inspector (EN/DE), log codes in `text.ts`, one preset only where something
        goes wrong with the option off (e.g. a rename the hand-kept list misses), pinned on both engines
- [ ] Second examples for the modules, from the backlog below, one module at a time

## Additional examples (backlog)

- Explorer: B in A/B compare with its own settings instead of a setup; a rate limit that counts requests (a burst
  limit the polite pause avoids).

- `quality/rules`: the aggregate check as an engine rule (the Explorer's silent-zero preset would then warn; its
  story and pins change); a "no count goes down since the last run" rule; checks written as SQL that return the
  failing rows (dbt-style tests).
- `quality/quarantine`: the dead-letter list as a table in the database; quarantining a `teams` row (its children
  follow) with a real failing rule.
- `quality/schema-drift`: per field, which label filled it on each day (Team colors → Colors); a drift alarm that
  stops the run in the Explorer.
- `quality/reconciliation`: a day where the count balances by chance (one missing, one extra) and only the keys
  tell; reconciling `personnel` rows written against the changes the run detected.

- `operations/incremental`: a watermark on `extraction_date` in SQL; deletes in the source (a team that leaves).
- `operations/run-log`: the log written by the Explorer for every run; alert fatigue (thresholds that fire too
  often).
- `operations/dags`: tasks that run in parallel and the time it saves; sensors (wait for the source to change).
- `operations/backfill`: the date guard as a condition on the upsert, with a `valid_from` column on the current
  tables; backfilling a range of days in parallel vs in order.
- `operations/testing`: a property-based test (any infobox with a count must give that count); turning a
  production incident into a golden test step by step.

- `extract-web/table-grid`: the 2019/2020 layout (no Conference column, the conference as a `colspan=8` row) as a
  second example; a colspan example; `pd.read_html` on the same table in the Python panel.

- `extract-web/http-requests`: a 404 for a renamed team page (Washington Redskins on 2026); `HTTPAdapter` +
  `urllib3 Retry`; jitter on backoff.
- `extract-web/polite-scraping`: `urllib.robotparser` and `can_fetch`; conditional requests (ETag, 304); an on-disk
  cache (`requests-cache`).
- `extract-web/html-selectors`: `soup.select('table.wikitable')` (several matches on the full page); finding a table
  by its heading; a row-count check right after extraction.
- `extract-web/infobox-labels`: 2019 (the class-based finder fails, a text-based one works); parsing "Established …"
  from the full-width row; fuzzy label matching vs explicit aliases.
- `extract-web/text-pitfalls`: the Owners row ("Kraft GroupRobert Kraft" glued); `<br>` as a line separator
  (`get_text('\n')`); footnotes `[2][3][4]` in the Colors cell (chapter 3).

- `pipelines/what-is-etl`: the same journey on 2019 (extract finds nothing); a renamed franchise (Washington).
- `pipelines/etl-vs-elt`: whole raw HTML pages (a data lake) vs extracted label rows; dbt-style SQL models; ELT on
  the 2019 pages.
- `pipelines/batch-vs-streaming`: micro-batches (every 8 pages); a change feed between snapshot days (coach
  changes); late or out-of-order events.
- `pipelines/idempotency`: a run that crashes halfway and is restarted (db-drop + transaction); two days with a
  real coach change (Mayo → Vrabel), personnel "changes" vs "latest"; idempotency keys for event streams.

- Engine ideas for Phases 5–7: bulk (multi-row) inserts vs row-by-row; SCD2 with `valid_from`/`valid_to` (needs a
  schema change); an inner vs left merge knob; parsing "Established November 16, 1959" from the full-width
  infobox row on 2019–2024 (no "Founded" label then); a "replace with zero rows" story (today the load skips
  when no team was extracted, as the notebook does).

- `cleaning/footnotes`: the Colors column (`[ 4 ] [ 5 ]`); the `*`/`†`/`[G]` marks on team names in the NFL table.
- `cleaning/type-coercion`: `format='mixed'` as a fourth date option; the 2019–2024 "Established" row.
- `cleaning/missing-values`: conference championships (3 teams without a row on 2026); `fillna` vs a NULL policy in
  the load.
- `cleaning/renames`: conference names ("American Football Conference" → "AFC", 2019–2022); Wikipedia's `pageid`
  as a key that survives renames (Raiders 22312, Washington 33673 on every day).

- `shaping/normalise`: team facts (stadium, colours) as a third group once their labels are read on every day.
- `shaping/keys`: a franchise table keyed by `pageid` in the load (engine option).
- `shaping/merges`: `validate='one_to_one'` with a duplicated key; merging the API category list with the table.
- `shaping/dedupe`: near-duplicates (`Mark and Carol Davis` vs `Mark & Carol Davis`, `Stephen M. Ross` vs
  `Stephen Ross`); an A → B → A history.

- `load/load-order`: `ON DELETE CASCADE` vs restrict; deferred constraints (`DEFERRABLE INITIALLY DEFERRED`) that
  check foreign keys at COMMIT; `TRUNCATE … CASCADE`.
- `load/upsert`: MySQL's rows-affected 2 for an update; upserting the child tables (`conferences` by `team_id`);
  `MERGE` (PostgreSQL 15+); an upsert that only updates when a value differs (`WHERE … IS DISTINCT FROM`).
- `load/history`: storing `valid_to` in the load (UPDATE the old version, INSERT the new one) as an engine option;
  a history of `teams` (stadium, website) instead of personnel; joining a fact to the version valid on its date.
- `load/transactions`: savepoints for per-team recovery; a staging table swapped in at the end (load beside, then
  rename); several runs at once (locks, isolation levels).
- `load/bulk`: PostgreSQL `COPY` as a third way; a failed batch retried row by row; batching the personnel
  `changes` rule (the NOT EXISTS per row).

- `extract-sources/api-vs-scraping`: `action=parse` (rendered HTML through the API); Wikidata claims instead of
  infobox text; parsing wikitext with `mwparserfromhell`; mapping renamed templates.
- `extract-sources/json-flatten`: flattening the `categorymembers` answer; `explode` for list fields; two tables
  (pages and revisions) joined on `pageid`.
- `extract-sources/pagination`: `cmnamespace=0` as a server-side filter; a delay between pages; resuming from a
  saved token.
- `extract-sources/csv-encodings`: quoting (a comma inside a value); `utf-8-sig` and the byte order mark; `;` as the
  delimiter (German Excel).
