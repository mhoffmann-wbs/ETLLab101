<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A name is a label, not an identity. Over the five snapshot days two NFL franchises changed their name: the Oakland
Raiders became the Las Vegas Raiders (2020-09-15), and the Washington Redskins became the Washington Football Team
(2020-09-15) and then the Washington Commanders (2022-09-01). The other 30 teams kept their names.

The pipeline identifies a team by `team_name`, which is `UNIQUE` in `teams`, and upserts. A name it has never seen is
a new team, so it inserts a row. The old row is never touched again. Step through the days below, first with the name
as it is.

<Lesson />

Keyed by name, `teams` grows from 32 to 34 rows on the day of the first renames, then to 35, and stays there. Three
rows are stale at the end: nothing writes to them any more, and they stay forever. Worse, the story of one
franchise is cut into pieces: Washington's head coaches (Jay Gruden, Ron Rivera, Dan Quinn) sit in three different
team rows, and the AFC West has five teams.

The fix belongs in the transform. A mapping from every old name to today's name (`RENAMES`, three entries) is applied
before the load: `df['team_name'].replace(RENAMES)` in pandas, or a `team_renames` table with a `LEFT JOIN` and
`COALESCE` in SQL. Now `teams` stays at 32 rows, and each franchise has one row with its whole history. The mapping
is data you maintain: the next rename needs a new line, and nothing warns you when you forget it. Spotting unknown
names is a job for checks (<ModuleLink to="quality" />). The alternative is a stable key, such as a franchise id,
with the name as an ordinary attribute that gets updated; the load decides how that works
(<ModuleLink to="shaping" /> is about keys, <ModuleLink to="pipelines/idempotency" /> about upserts).

<TryThis>

- Stay on _name as it is_ and step through the days. On which day does `teams` grow, and by how many rows?
- Switch to _mapped to today's name_ and step again. How many rows does `teams` have on each day?
- The setup is rebuilt on each run, so change the query: in _mapped_ mode, extend the join to
  `ON r.old_name = d.team_name AND r.old_name <> 'Washington Redskins'`, as if that line were missing from
  `team_renames`. Which team shows up again?
- In the Python code, add a fictional rename to `RENAMES`, for example `'Las Vegas Raiders': 'Sin City Raiders'`, and
  run it in _mapped_ mode. What happens to the names, and why is such a mapping a maintenance task?

</TryThis>

For the missing pieces of a row, see <ModuleLink to="cleaning/missing-values" />.

**Takeaway:** a name is not a key. If the name is the key, every rename creates a new entity and leaves a stale
row behind. Map old names to today's name in the transform, or key by something stable, and keep the mapping up to
date.
