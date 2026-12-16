<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Run a pipeline that appends a row per team every time and you get duplicates, whether you meant to or not. Run it by
accident twice on the same day and every row is there twice. Run it every day and most rows repeat the day before.
Removing duplicates sounds like one call, but first you have to decide what “the same” means: which columns two
rows must share.

The data is the `personnel` table such a pipeline leaves behind: 32 rows per run, each with a `personnel_id` that
the database made up. Try both cases, five daily runs (2019-09-01 to 2026-12-01, 160 rows) and the last day run
twice (64 rows), with each of the three keys. The table shows three teams: the Chiefs, whose people never change,
the Patriots, who change their coach, and the Raiders, who change something on every run.

<Lesson />

With all columns as the key, nothing is a duplicate, because `personnel_id` is different in every row. Without
it the second run of the same day is gone (64 → 32), but five days still give 160 rows, because `extraction_date`
differs. Only the comparison of team and people finds the 121 distinct states. A surrogate id and a load timestamp
describe the load, not the team. They never belong in the comparison.

`SELECT DISTINCT team_name, owner, president, head_coach, general_manager` gives the same count as the third key.
`DISTINCT` treats two `NULL`s as equal, as `drop_duplicates` does.

Two cautions. First, `drop_duplicates` removes a state that comes back later. If a team went from A to B and back to
A, the last A row would be dropped as a duplicate of the first and you would lose the return. “Insert a row only
when something changed since the last run” keeps it. In these five days no team goes back to an earlier state, so
both rules give 121 rows, but that is a property of this data. Second, `keep='first'` is a choice: `keep='last'`
keeps the newest copy of each group instead.

The cheapest deduplication is not creating duplicates. A load that does an upsert, or inserts only on change, can
run twice without harm, which is what <ModuleLink to="pipelines/idempotency" /> is about. Cleaning up afterwards is
for data you did not load yourself.

<TryThis>

- Pick _five days_ and _all columns_. How many rows does `drop_duplicates()` drop, and why? Then switch to
  _all but personnel_id_. Which column still keeps the Chiefs’ five rows apart?
- Switch to _the same day, run twice_ and compare all three keys. Which ones catch the second run, and which do not?
- Pick _five days_ and _team + the four people_. The Patriots keep 3 rows. Which `extraction_date`s survive, and which
  coaches stand in them? Then change `keep='first'` to `keep='last'` in the Python code (the call is
  `df.drop_duplicates(subset=[…], keep='last')`). Which date survives for the Chiefs now (2026-12-01), and which for
  the Patriots’ first state (2022-09-01)?
- Run the SQL on both scenarios. Which two numbers does it return, and which key is `DISTINCT` equal to?

</TryThis>

Decide first what makes two rows the same, then remove them. Surrogate ids and load timestamps never belong in
that comparison, and the cheapest dedupe is not to create duplicates in the first place. Matching rows
that are not exact copies, such as the same team under two spellings, is a different problem: see <ModuleLink to="cleaning/renames" />. How the pieces fit together before this step is in <ModuleLink to="shaping/merges" />, and putting the result into tables is the next chapter, <ModuleLink to="load" />.

**Takeaway:** Duplicates are always relative to a key. Choose the columns that define “the same”, leave out surrogate
ids and load timestamps, and prefer a load that does not create duplicates over one that you have to clean.
