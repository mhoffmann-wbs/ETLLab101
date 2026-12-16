<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

The transform split the data into four tables: `teams` and three tables that point to it with a `team_id`
(see <ModuleLink to="shaping/normalise" />). A foreign key says that such a row may only exist when its team does.
So the order of the loads matters: parents first when you fill the tables, children first when you empty them.

A child row also needs the right `team_id`. The `ids` style writes the numbers the transform expects (1 and 2), like
`DataFrame.to_sql`. The `lookup` style asks `teams` for the id by name with `INSERT … SELECT`, which is what the
pipeline of this app does. Arrange the four tables, pick a style and press the buttons.

<Lesson />

Children first with `ids`: the three child inserts fail with a foreign key error and only `teams` gets its 2 rows.
With `lookup` there is no error at all, but the child inserts find no team and insert 0 rows. That is the worse
case, because nothing tells you that data is missing. The statements that ran fine are not undone by a later one,
so check the row counts after a load, not only the absence of errors.

Emptying runs the other way round: while child rows exist, deleting from `teams` fails. After emptying and loading
again the database numbers the teams 3 and 4, because ids are not reused. Now `ids` points to teams that no longer
exist, while `lookup` still finds the right ones. Loading twice is a different problem: see <ModuleLink to="pipelines/idempotency" /> and <ModuleLink to="load/upsert" />. More on keys in <ModuleLink to="shaping/keys" />.

<TryThis>

- Load _parents first_ with `ids`, then with `lookup`. Is the outcome different?
- Move `teams` to the bottom and load with `ids`. Which inserts fail, and how many rows does `teams` end up with?
  Start over and repeat with `lookup`. What changed, and what did you not get?
- Load in the safe order, then empty with _teams first_. Which statement fails? Empty children first instead.
- After emptying, load again with `ids` and look at the team_ids in `teams`. Why do all child inserts fail now?
  Start over, repeat the cycle with `lookup`.
- Load twice in the safe order. Which tables refuse the second load, and which take the rows again?
- Run the SQL panel with a wrong order. It stops at the first failing statement, so the later ones do not run.

</TryThis>

Parents are loaded before their children and emptied after them. That is why the pipeline in this app writes its
tables in the order `teams`, `conferences`, `personnel`, `championships`.

**Takeaway:** With foreign keys, load parents first and empty children first. Let child rows look up their
`team_id` instead of assuming it, and check row counts, because a wrong order can lose data without an error.
