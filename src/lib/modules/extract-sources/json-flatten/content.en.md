<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

An API answers in JSON, and JSON nests. The answer below comes from the Wikipedia API: a request for the
source text (the wikitext) of four NFL team pages, the AFC East division, as of 2026-12-01. It is an object with a list of
pages. Each page has a list of revisions (the saved versions of the page), each revision has `slots`, and the slot
holds the content. A table wants none of that. It wants rows and columns. Flattening means making three choices:
**what one row is** (a page? a revision?), **which parent fields to repeat** on every row (`pageid`, `title`), and
**how nested keys become column names** (`slots.main.content`).

pandas does this in one call, `pd.json_normalize(data, record_path=…, meta=…)`. Objects become dotted column names.
Lists do not: they stay in the cell until you name them as the `record_path`.

<Lesson />

The marked nodes in the tree are the ones that become rows. A cell marked “still nested” means the flattening
stopped there. The data is not lost, but you cannot filter, join or load a list in a cell.

<TryThis>

- Set **One row per** to _the whole answer_. What is in the `query.pages` column? How many pages does the list hold?
- Set it to _revision_ and keep _nothing_ from the parent. Which team is row 3? Can you tell from the table alone?
- Why is `slots.main.content` one column and not three levels? Look at the tree: what is the value at the end of
  that path?
- What would you do if a page had 2 revisions (`rvlimit=2`)? With `record_path='revisions'` and `meta`, that page
  gives 2 rows, each with its own `revid` and the same `pageid` and `title`. The row count is then the number of
  revisions, not the number of pages.

</TryThis>

What the next steps need is the wikitext of each page and the title that says which team it belongs to (what to do
with the wikitext is the topic of <ModuleLink to="extract-sources/api-vs-scraping" />). The JSON around it is only
the envelope. Flattening is the step that takes the envelope off and keeps what the later steps need. Where a page and
its revisions are really two things, the better answer is two tables linked by a key. <ModuleLink to="shaping" />
comes back to that.

**Takeaway:** nested JSON becomes a table once you decide what one row is, name the list that holds those rows
(`record_path`), and repeat the parent fields you still need (`meta`). Dotted column names show where each value
came from. A list left in a cell means the job is not done.
