<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Every daily run extracts the same seven facts per team: name, conference, division, owner, president, head coach and
general manager. The simplest thing to store is exactly that: one wide table with a row per team and run. It works, and
it grows by 32 rows every day, almost all of them saying what yesterday's row already said.

Step through the five runs below. Two teams are shown: the Kansas City Chiefs, whose people never changed, and the New
England Patriots, whose head coach changed twice. Hatched cells only repeat the same team's row of the run before.

<Lesson />

After five runs the wide table has 160 rows. The pipeline stores the same information in four tables:

- `teams` and `conferences` have 32 rows each and never grow, because no team changed its conference or division in
  the snapshots.
- `personnel` gets a row only when one of the four people changed: 32 rows after the first run, then 49, 75, 96 and 121.
  The Chiefs have one row, the Patriots three (2019 Bill Belichick, 2024 Jerod Mayo, 2026 Mike Vrabel).
- Of the 1120 cells of the wide table (7 columns, 160 rows), 754 only repeat the run before.

Nothing is lost: the wide view is one `JOIN` away, as the SQL panel shows (it lists one row per personnel state). What
changes is where each fact lives. A fact stored once has one place to update and cannot disagree with itself, and
history exists only where something changed. How a row finds its team is the job of keys
(<ModuleLink to="shaping/keys" />), and the "only when it changed" rule is an upsert
(<ModuleLink to="pipelines/idempotency" />). If a team is renamed, the one place to fix is the name
(<ModuleLink to="cleaning/renames" />).

<TryThis>

- Step from 1 to 5 runs. How many wide rows and how many `personnel` rows do the Chiefs have at the end? And the
  Patriots?
- Which runs add a `personnel` row for the Patriots? Which cells of the wide table are not hatched in those rows?
- In the SQL panel, add `WHERE t.team_name = 'New England Patriots'` before `ORDER BY`. How many rows come back, and
  which column changes between them?
- In the Python code, add `print(len(wide) - len(personnel))` at the end and run it with 5 runs. What does the number
  count?

</TryThis>

**Takeaway:** store each fact once and let history grow only where something changes. A wide table repeats what did
not change on every run; split into `teams`, `conferences` and `personnel`, the same information takes far fewer
rows and a `JOIN` brings the wide view back.
