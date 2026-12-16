<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A table that only holds the current state answers “who is the head coach?” and forgets everything before. Keep
every change instead and it can also answer “who was the head coach last year?”. The trick is old and simple: load a
row only when something changed, and give each row a validity period, `valid_from` and `valid_to`. Each row is then
a _version_ of the team. This is called a slowly changing dimension of type 2.

The pipeline here loads `personnel` this way: a new row only when the owner, president, head coach or general manager
changed. Over 5 runs that gives 121 change rows for 32 teams, and on the first run every team has one (32). These are
the same rows that <ModuleLink to="shaping/dedupe" /> deduplicated. A version is valid from its `extraction_date`
until the next version of the same team arrives. `valid_to` is exclusive, and `NULL` means current. Pick a team and a
day. The Chiefs have 1 version, the Patriots 3, the Raiders 5.

<Lesson />

The question “who was it on day X?” is the as-of query: `valid_from <= day AND (valid_to IS NULL OR day < valid_to)`.
Exactly one version matches, or none. For the Patriots, the table says Bill Belichick from 2019-09-01 to 2024-09-01,
Jerod Mayo to 2026-12-01 and Mike Vrabel from then on (current). As of 2019-01-01 there is no version at all.

Here `valid_to` is not stored. The window function `LEAD` derives it from the next row of the same team, and it works
the same on PostgreSQL and SQLite. The other common way is to store it: when a change arrives, you `UPDATE` the old
row to set its `valid_to` and `INSERT` the new one. That makes reads simpler and writes more work, and the two
statements belong in one transaction.

One caveat decides how far you can trust the dates. They are the days the pipeline _saw_ the page, not the days
things happened. The pipeline ran on 2019-09-01, 2020-09-15, 2022-09-01, 2024-09-01 and 2026-12-01, and between
runs it knows nothing. As of 2025-06-01 the table says Jerod Mayo for the Patriots, because that is what it saw on
the last run before. A change is dated by the run that found it, and a change that comes and goes between two runs
is never seen. Running more often narrows the gap, but never closes it. Loading only on change also keeps the load
safe to repeat: see <ModuleLink to="pipelines/idempotency" /> and <ModuleLink to="load/upsert" />.

<TryThis>

- Pick the Patriots and set the day to 2025-06-01. Which version is valid, and which `valid_from` and `valid_to` does
  it have? Then move to 2024-09-01 and to 2024-08-31. Why does the boundary day belong to the new version?
- Set the day to 2019-01-01. What does the SQL return, and what does the table say?
- Compare the Chiefs and the Raiders. How many versions does each have, and what does that say about how often their
  people change?
- Change `LEAD(extraction_date)` in the SQL to `LAG(extraction_date)`. What do you get in `valid_to`, and does the
  as-of filter still find the right row?

</TryThis>

Keeping history means loading a row per change with a validity period, so you can ask what was true on any day. The
dates only tell you when the pipeline looked.

**Takeaway:** Load a row only when something changed and give it `valid_from` and `valid_to`. An as-of query picks
the version with `valid_from <= day < valid_to`, and the dates are the days you saw the change, not the days it
happened.
