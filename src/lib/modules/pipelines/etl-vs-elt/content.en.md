<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Every pipeline extracts, transforms and loads (<ModuleLink to="pipelines/what-is-etl" /> shows the three steps). The
order is a choice. In **ETL** your code transforms the data before it is loaded: only the finished rows reach the
database. In **ELT** you load the raw data first and transform it inside the database, with SQL.

The difference shows when the transform is wrong. Take the infoboxes of NFL team pages on Wikipedia, the box of facts
on the right of each page. Every row in it has a label and a value, such as “Head coach” → “Mike Vrabel”. Your transform
turns them into columns with a list of labels per column: “Owners” fills `owner`, “Colors” fills `colors`. But in
2024 the pages said “Owner(s)” and “Team colors”, so on those pages `owner` and `colors` stay empty. (Why labels
change, and how to cope with it, is the topic of <ModuleLink to="extract-web/infobox-labels" />.)

With ETL the raw data is gone after the transform. You fix the label list and run the whole job again: the NFL page
for the list of teams plus the 32 team pages, 33 requests. With ELT the raw rows are still in a table. You fix the
SQL and run it again, with no new request.

<Lesson />

The query pivots the raw rows (one per label) into one row per team, with `MAX(CASE WHEN label IN (…) THEN value END)`
for each field. A label that is not in the list gives `NULL`, not an error.

<TryThis>

- Run the first query. Which teams have no owner, and why? Look at the labels in the raw table.
- Add `'Owner(s)'` to the owner list and `'Team colors'` to the colors list, then run it again (or switch to _after
  the fix_). How many requests did that fix cost?
- What does the raw table store that the target tables never need? Think of “Fight song” and “Mascot”.
- When would you still choose ETL? Think of a source you may not store, or a target that must stay small and clean.

</TryThis>

The ELT price is real. You keep more data, and you need a database that can do the transform. ETL keeps the target
small and clean, and it is the right choice when the raw data is large, sensitive or not allowed to be stored. The
Python code above is ELT in miniature: it loads every infobox row into an in-memory `sqlite3` table, then runs the same
SQL.

**Takeaway:** ETL transforms before loading and keeps only the result. ELT loads the raw data first and transforms
it in the database, so a wrong transform is fixed by editing SQL, not by fetching the sources again.
