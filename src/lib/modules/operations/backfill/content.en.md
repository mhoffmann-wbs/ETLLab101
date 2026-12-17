<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A scheduled run belongs to a day, its **logical date**: the run "for 2022-09-01" reads the source as it was on that
day and writes `2022-09-01` into `extraction_date`, whenever it actually runs. Most of the time the two dates are
the same. When a run fails, they come apart: the run for that day happens later, or never. Running past logical dates
late is called a **backfill**. The same happens when a new pipeline loads the years before it existed, or when a fixed
pipeline reruns the days it got wrong.

Below, the run for 2022-09-01 failed. The other four days ran on time. There are four ways to deal with it, and each
is compared with the five runs that went through on time.

<Lesson />

**Skipping it** leaves the current tables exactly right, because the last run wrote them. But the history in
`personnel` lacks 18 sets of people that only the run of 2022 saw, such as Lovie Smith, who coached the Texans for one
season, and Nathaniel Hackett at the Broncos. Nothing will ever record them again: the pages have changed since.

**Backfilling it** fills that gap and breaks something else. The tables `teams` and `championships` hold one row per
team, the current state, and the load overwrites it with whatever it extracts. Coming after 2026-12-01, the run of
2022 writes 211 older values over newer ones. City, state, stadium, founding year and website go back to `NULL` for all
32 teams, because the run of 2022 does not read them. The Seahawks go back to one league title. Nothing failed. Only an
alert on the data notices: the league titles add up to 86 instead of 111 (see <ModuleLink to="operations/run-log" />).

The history suffers too. The load inserts a row into `personnel` only when the people differ from the team's latest
row. That rule assumes the days arrive in order. The backfill compares 2022 with 2026, not with 2020, so it inserts 11
rows that repeat the people of the team's row from 2020. And a query that takes the row inserted last as the current one now
says that Bill Belichick coaches the Patriots. Sorted by `extraction_date`, the answer is right in every plan.

**Backfilling, then rerunning the last day** puts the newest data back on top: the current tables are right again,
with one run more. The 11 repeated rows stay. **Rebuilding** empties the tables and runs every day in order. It ends
exactly where the runs on time ended, and it costs nine runs instead of five. With years of daily runs, that is the
price of a rebuild.

The cleaner fix is in the load: a run never overwrites the current state with an older logical date. The Python panel
below shows that guard. In a database it is a condition on the upsert, which needs a column with the date the current
row comes from (see <ModuleLink to="load/upsert" />).

<TryThis>

- Run "backfill it". Which columns differ, and why does `conferences` not appear among them?
- Compare "backfill it" and "backfill, then rerun the last day". What did the extra run fix, and what did it not fix?
- After "backfill it", run the SQL query. Which row of the Patriots comes last, and which one has the latest date?
  Change the query so that it returns the current coach whatever order the runs came in.
- In the Python panel, switch the guard on with the plan "backfill it". What is the current state in the end?
- A rebuild of five days costs five runs. How many runs would a rebuild cost if the pipeline had run every day for two
  years? What would rerunning only the last day cost?

</TryThis>

**Takeaway:** every run belongs to a logical date, and the date goes with its rows. A backfill runs a past date late:
history tables take it as one more dated row, but a table that holds only the current state must not let an older date
overwrite a newer one. Either guard the write by date, or run the newest day again after the backfill.
