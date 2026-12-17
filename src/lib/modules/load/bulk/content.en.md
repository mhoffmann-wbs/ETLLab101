<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

The run of 2026-12-01 gives 128 rows: 32 each for `teams`, `conferences`, `personnel` and `championships`. The
simplest load sends one `INSERT` per row, 128 statements. Every statement is a **round trip**: the pipeline sends
it, waits until the database answers, then sends the next one. On the same machine that wait is tiny. Across a
network it is often the largest part of the whole load.

A **bulk** load puts many rows into one statement, `INSERT … VALUES (…), (…), (…)`. With 32 rows per statement the
same 128 rows need 4 round trips instead of 128. At 30 ms per round trip, a common figure between two cloud
regions, that is 3.84 s against 0.12 s, before the database has done any real work.

Below, the tables are empty and the run of 2026-12-01 is ready to load. You choose how many rows go into one
`INSERT` and how far away the database is. The table of round trips updates right away; **Load** writes the rows
on the SQL engine in your browser. The child tables find their `team_id` with one `INSERT … SELECT` over a list of
rows written as `VALUES`, joined to `teams` by name.

<Lesson />

There is a price. A statement is all or nothing, even without a transaction: if one of its rows breaks a
constraint, none of its rows is written. Here `championships` has a `CHECK` that allows 0 to 100 league
championships. Read the text glued together (see <ModuleLink to="extract-web/text-pitfalls" />) and 10 teams get
numbers like 62001. Row by row, the database refuses those 10 rows and the other 22 get in. With 4 rows per
statement only 8 get in, and with 8 or more not a single one, because every batch holds at least one bad row.

pandas makes the same choice in `to_sql`. By default it hands all rows to `executemany`: one prepared `INSERT`,
run once per row. `method='multi'` writes a `VALUES` list with `chunksize` rows per statement. Either way `to_sql`
runs everything in one transaction, so one refused row leaves the table empty.

<TryThis>

- Set the round trip to 30 ms. How much time do 1 and 32 rows per `INSERT` cost? Switch to the same machine: is
  the difference still worth thinking about?
- Load with 1 and with 32 rows per `INSERT` and compare the measured time. Then look at the SQL of the first
  statement each time.
- Turn the glued text on and load with 1, 4, 8 and 32 rows per `INSERT`. How many `championships` rows get in each
  time, and which teams went down with the first refused statement?
- In the SQL panel, run the three statements. Which `championships` rows exist afterwards? Remove the Dolphins'
  row from the `VALUES` list and run again.
- In the Python panel, change `chunksize` and count the `INSERT`s. Then put `62001` into one row: how many rows
  does each load leave?

</TryThis>

How to keep bad rows away from the database before they cost you a whole batch is the topic of <ModuleLink
to="quality/quarantine" />. Why a load that stops half-way should run in a transaction is the topic of <ModuleLink
to="load/transactions" />.

**Takeaway:** every statement costs a round trip, so send rows in batches when the database is far away. A batch
fails as a whole, so check the rows before you load them, or fall back to row by row for the batch that failed.
