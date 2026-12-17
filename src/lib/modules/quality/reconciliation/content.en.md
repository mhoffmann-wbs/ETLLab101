<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Checks on a batch look at the rows a run is about to load (see <ModuleLink to="quality/rules" />). They cannot see
what is already in the target, and they cannot see rows that never made it into the batch. **Reconciliation** closes
that gap: after the run, you count what arrived and compare it with the source.

There are two ways to compare. **Counts** are cheap: the source lists 32 teams, so 32 team pages should arrive, and
the target should hold 32 teams and 32 rows of `championships`. **Keys** say more: which team names are in the target
but not in the source, and which are in the source but missing from the target. A count can come out right by
chance, with one row missing and another one extra. A comparison of keys names both.

Below, three pipelines run over the five snapshot days, starting from empty tables. One is the reference. One
identifies a team by its name instead of its franchise. One forgets to clean the `*` and `†` signs from team names.

<Lesson />

The reference is balanced on every day. Keyed by name, every batch has exactly 32 rows, so a row count on the
batch passes every day. The target still grows: 34 teams after 2020-09-15 and 35 from 2022-09-01. When the Raiders
moved to Las Vegas and Washington changed its name twice, the new name came in as a new team and the old one stayed.
Each of those rows is valid on its own. Only comparing the target with the source shows that "Oakland Raiders" is no
longer a team (see <ModuleLink to="cleaning/renames" />).

Without name cleaning, 10 of the 32 names keep a sign, like "Chicago Bears\*†", so the URL built from them leads
nowhere. Only 22 team pages arrive and only 22 teams get a row in `championships`, from the first day on. From 2020
the old names pile up in `teams` too, as with the pipeline keyed by name. In 2024 the Bears' signs changed from "\*†"
to "†", and that alone made them a new team in the target.

<TryThis>

- Run the reference, then the pipeline keyed by team name. On which day does the target stop matching the source?
  Which names are only in the target?
- Keyed by name, a check on the batch sees 32 rows every day. Why can it not notice the problem?
- Run "names not cleaned". Which reconciliation fails from the first day, and which only later? Which names are only
  in the target on 2024-09-01?
- In the SQL panel, after a run keyed by name: turn the second query around, so that it lists the teams of the source
  that are missing from the target.
- In the Python panel, what does `_merge` say for a key found in both tables, and what for a key found only in the
  target?

</TryThis>

The Explorer's preset "The rename" runs the pipeline keyed by name. Its scoreboard compares every pipeline with the
reference team by team, which is a reconciliation too.

**Takeaway:** after every run, compare the target with the source: counts at each step (pages, rows, tables), and
keys where you can. Checks on the batch catch bad rows. Reconciliation catches rows that are missing or should not be
there at all.
