<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

So far every run starts from nothing: it downloads all 33 pages and writes all 128 rows. When a pipeline runs every
day, most of that is the same as the day before. An **incremental load** does only the part that changed. There are
two common ways to find that part.

A **watermark** is a marker the source gives you that grows with every change: a "last modified" time, an id that
counts up, or, on Wikipedia, the revision id of a page. After each run you save the highest one you have seen, and
the next run asks only for what is newer. That saves downloads as well as writes, but it needs a marker you can
trust, and the marker is only as fine as the source makes it: one revision id covers a whole page.

A **hash** needs no help from the source. You download and extract as usual, compute a short fingerprint of each
row, compare it with the hash saved after the last run, and write only the rows whose hash differs. That saves writes,
not downloads.

Below are the four steps between the snapshot days. Pick a step and a strategy.

<Lesson />

The snapshot days are one to two years apart, and every one of the 33 pages was edited in between. So the
watermark sees 33 new revisions on every step and saves nothing. How much a watermark saves depends on how often the
source changes compared to how often you run. And a page can get a new revision for an edit far away from the
infobox, which changes none of your rows.

The hash writes 52 to 75 of the 128 rows. `conferences` is written only for teams with a new name, because no team
changed its conference. A hash sees every edit, including those that do not matter to you: from 2019 to 2020 the Jets'
colors went from "Spotlight white" to "spotlight white". Hash only the columns you care about, or normalise the
values before you hash them. Note also what neither strategy sees: a team that disappears from the source leaves its
old rows behind, and only comparing keys finds them (see <ModuleLink to="quality/reconciliation" />).

<TryThis>

- Reload everything on each step: how many pages and rows? Then switch to the watermark. Why does it save nothing
  here?
- Switch to the row hash. Which table is written least, and why?
- On 2019 → 2020, look at the changes in `teams`. Which of them would you rather not write?
- On 2022 → 2024, find the Patriots in `personnel`. What changed?
- In the Python panel, `row_hash` covers all three counts. Make it hash only the league count (`row[1:2]`) and run
  it again: how many rows still count as changed?

</TryThis>

Writing only changed rows is what the `personnel` table has done all along: a new row only when something changed
(see <ModuleLink to="load/history" /> and <ModuleLink to="pipelines/idempotency" />).

**Takeaway:** a watermark saves downloads but needs a trustworthy marker from the source; a hash works on any source
but still downloads everything. Decide which columns count as a change, and remember that neither one notices a row
that is gone.
