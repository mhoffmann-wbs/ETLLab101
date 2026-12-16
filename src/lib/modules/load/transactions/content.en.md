<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A load is not one write but many. The load of the NFL pipeline sends 124 statements to the database, one after the
other: first all of `teams`, then `conferences`, `personnel` and `championships`. A database connection can drop at
any point in between. What do the tables look like then?

Each statement is committed on its own by default. Whatever ran before the drop stays, whatever came after never
happens. A **transaction** changes that: you start it with `BEGIN`, and `COMMIT` makes all its statements count at
once. If the connection drops before the `COMMIT`, the database throws every one of them away.

Below, the tables hold the pipeline's run of 2024-09-01. The load of 2026-12-01 is about to update them, and you
decide after which statement the connection drops and whether the load runs in a transaction. The Patriots changed
in all three places that day: a new stadium in `teams`, a new head coach in `personnel`, one more conference
championship in `championships`.

<Lesson />

Without a transaction, the tables are half 2024, half 2026: a state that never existed on any day. With one, nothing
of the failed load is visible. A retry that completes ends in the same place either way, because the load is an
upsert and `personnel` only gets changed rows (see <ModuleLink to="pipelines/idempotency" />). But in between, readers
of a table without a transaction saw the mixed state.

<TryThis>

- Drop the connection after 34 statements without a transaction. Which of the Patriots’ three values come from 2026,
  which from 2024? Move the drop to 98 and compare.
- Turn the transaction on and run again at 34, then at 98 and at 0. What do the tables look like each time, and what
  do the cells of the statements that did run look like?
- Press **Retry** in both modes. Do they end in the same state? What did a reader see in between?
- In the SQL panel, run the three statements and read the error. Then type `COMMIT;` as the only statement, run it,
  and check with `SELECT stadium FROM teams;`. Do this in PostgreSQL and in SQLite: what happens to the `UPDATE`
  that ran before the error?

</TryThis>

How a load writes its rows (update, or insert and skip) is the topic of <ModuleLink to="load/upsert" />, and in
which order its tables go in is the topic of <ModuleLink to="load/load-order" />. The Explorer has the same
transaction switch on its load node, so you can try it on a whole pipeline.

**Takeaway:** a load that can stop half-way needs to be all or nothing. Wrap its statements in a transaction, so a
drop leaves the tables as they were and a retry starts clean, and know that an error inside a transaction behaves
differently in PostgreSQL and in SQLite.
