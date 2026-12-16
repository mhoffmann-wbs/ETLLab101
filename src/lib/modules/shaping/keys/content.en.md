<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A key is whatever lets you say "this is the same team as yesterday". There are two kinds. A natural key comes from the
source: the name on the page, the page URL, or the `pageid` Wikipedia gives every page. A surrogate key is made up by
your database: the `team_id` it hands out when a row is inserted. Which one can you trust? Pick a team below and read
across the five snapshot days. Cells that differ from the day before are tinted.

<Lesson />

Read the table by column. The name and the URL are natural keys, but they follow the page: Washington has three names
and so three URLs, and the Raiders two. The `pageid` stays the same. Wikipedia keeps it
when a page is renamed, because a rename moves the page, and the saved API answers (the Python panel above) give the
same number under every name (<ModuleLink to="extract-sources/api-vs-scraping" /> shows the API). A natural key is
only as stable as the source keeps it, so ask what the source does on a rename before you pick one.

The `team_id` is a surrogate key, and what it does depends on the load, not on the team. With _replace_ (delete everything, insert
again) the database numbers the rows from scratch, so even the Patriots, who never changed their name, get a new
`team_id` in every run. Anything that stored an old `team_id` outside the pipeline, or child rows that were not
rewritten with it, now points to nothing or to a different team (<ModuleLink to="pipelines/idempotency" /> compares the load strategies). With an _upsert by name_ the id survives
runs, but a rename is a new name and so a new row with a new id: Washington ends on 84 after being 20. With an
_upsert by franchise_ the rename only updates the name and the id stays 20 on every day
(<ModuleLink to="cleaning/renames" /> shows the names side of this).

So keep a surrogate key stable in two ways: upsert on a natural key that does not change (the `pageid`, a franchise
code), or map renames to one name before loading. How rows from two sources are matched on such a key is the next
step (<ModuleLink to="shaping/merges" />); the step before split one wide table into tables that need these keys
(<ModuleLink to="shaping/normalise" />).

<TryThis>

- Pick _Washington_. Which `team_id` does the team have on 2024-09-01 under _replace_, and which under _upsert by
  name_? (116 and 84.)
- Pick _Patriots_. No column of the natural keys changes, yet one `team_id` column does. Which, and how many distinct
  values does it have?
- Pick _Raiders_ and read the _upsert by name_ column. On which day does the id change, and what would a table elsewhere
  that stored 16 point to on the later days?
- Step the day control and run the Python code for 2019-09-01 and for 2020-09-15. What changes in the output, what does not?

</TryThis>

**Takeaway:** a natural key is only as stable as the source keeps it (names change; the `pageid` survives a rename).
A surrogate key is only as stable as the load keeps it (replace renumbers everything). Keep it stable by upserting on
a natural key that does not change, or by mapping renames.
