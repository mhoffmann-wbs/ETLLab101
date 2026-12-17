<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A pipeline that runs every day needs a record of every run. Each run of the pipeline here produces a detailed trace,
but nobody reads 33 requests and over a hundred statements every morning. A **run log** keeps a few numbers per run, always the
same ones, so that runs can be compared: when it ran, its status, how long it took, how many requests it sent, how
many warnings and errors it had, how many rows each table holds afterwards. An **alert** is a rule on that log that
tells someone when a run looks different from the others.

The numbers come in two kinds. Some are about the run: its status, its time, its requests. Others are about the data
it loaded, such as the rows per table or the league titles of all teams added together, a number that should never
go down.

Below are four weeks of five runs each, starting from empty tables. Run a week, then switch alerts on and off.

<Lesson />

In the normal week the status is "warn" on four of five days, because of the 64 warnings about missing stadiums and
founding years: the status alone does not tell a normal day from a broken one (see <ModuleLink to="quality/rules" />).
The alert "titles dropped" fires on 2020 and 2022, and it is not a false alarm. Between those days, Wikipedia's
editors changed what they count: in 2020 the Packers' page said 4 league titles instead of 13, only the Super Bowls,
and in 2022 the Bears' page said 1 instead of 9. Nothing in the pipeline broke. The source did.

On the slow day every page arrives, thanks to the retries, and the run ends like any other. Only its time gives it
away: 66 requests and 57.7 seconds instead of 33 and 12.4. Retries hide failures, so log how many there were. The
partial load ends in an error, but its row counts look fine: 32 teams, 32 rows in `championships`, and `personnel`
even grew. And the silent zero passes every check on the run: status, time and row counts are normal. Only a
number about the data, league titles adding up to 0, notices it.

<TryThis>

- Run the normal week. On which days does an alert fire? Look at the league titles: what would you check before you
  call it a false alarm?
- Run the slow day. Which numbers in the log show that something was wrong, although nothing was lost?
- Run the partial load and switch off "failed". Which of the other alerts notices it?
- Run the silent zero with only "failed", "slow" and "shrank" switched on. What does the log tell you about that week?
- In the SQL panel, write "titles dropped" as a query: compare each run's `league_titles` with the run before
  (`LAG(league_titles) OVER (ORDER BY day)`).

</TryThis>

The run log here is computed from the trace of each run, which the Explorer shows step by step.

**Takeaway:** log the same few numbers after every run, about the run and about the data, and write an alert for each
kind of failure you expect. A status alone misses slow runs, half loads and wrong data that looks normal.
