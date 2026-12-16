<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Whole loads can append, replace or upsert, as in <ModuleLink to="pipelines/idempotency" />. Here you zoom into the
one statement. The `teams` table already holds the Patriots as the 2024-09-01 run left them: `team_id` 3, no stadium
yet (`NULL`), the mascot 'Pat Patriot'. The run of 2026-12-01 brings a stadium and a new website. It does not
mention the mascot. The `team_name` column is `UNIQUE`, so the database knows the row is already there. What it does
about that depends on how you write the statement.

Pick one of the four and read the row before and after. The checkbox decides whether rows in `conferences` point at
the teams. The pipeline in this app loads `teams` with the third kind of statement, for all its columns.

<Lesson />

Plain `INSERT` fails on the unique key: nothing is written. _Ignore_ does not fail, but it does not fix anything
either: the stale `NULL` stadium stays, and you only notice when someone asks for it. _Update_ is the upsert: the
new row is inserted, or, if the key exists, the named columns are updated. The row keeps `team_id` 3 and the mascot,
because the statement did not name it. This is the one that keeps ids stable, which is what the tables that point at
the team need (see <ModuleLink to="shaping/keys" />).

_Replace_ looks like an upsert but is a delete followed by an insert. With rows in `conferences` pointing at team 3,
the foreign key stops the delete. Without them it works, but the team gets a new `team_id` 4, and the mascot is
`NULL` because the statement did not name it. A replaced row forgets everything you did not write again.

Every database has its own spelling: PostgreSQL and SQLite use `ON CONFLICT`, MySQL uses `ON DUPLICATE KEY UPDATE`
and has `INSERT IGNORE` and `REPLACE INTO`. SQLite has `INSERT OR REPLACE`. PostgreSQL has no `REPLACE`, so the lesson
deletes and inserts. MySQL cannot run in the browser, so with MySQL chosen you see its text and the PostgreSQL
equivalent runs. In the Python code, `to_sql` can only append or replace a whole table, so it writes the new rows to a
staging table and lets one SQL statement merge them. Which table to load first when rows point at others is the subject of <ModuleLink
to="load/load-order" />.

<TryThis>

- Run _insert_. Which constraint is named in the error, and what does the row look like afterwards?
- Run _ignore_. No error, so is the stadium filled in? Then run _update_ and compare `team_id`, `stadium` and
  `mascot` with before.
- Pick _replace_ with the checkbox on, then off. What stops it, and what changes in the row when it works? Which
  column was lost, and why?
- Switch the dialect in the header and compare the four statements. Which dialects name the column that decides
  whether a row already exists, and which leave it to the table?

</TryThis>

When the row is already there, you decide between failing, skipping, updating and replacing. Upsert is the one that
updates the columns you name, keeps the id and leaves the others alone.

**Takeaway:** write the load as an upsert on a unique key. It can run again without harm, keeps the ids that other
tables point at, and does not erase columns it did not name.
