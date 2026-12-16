<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A merge matches rows by a key. A row whose key finds no partner is not an error to the merge, it is just a row
without a partner, and what happens to it depends on one word: `how`. The default is `inner`, which keeps only the
rows that matched. So a key that is slightly off loses rows, and no message tells you.

Here the page's teams table (conference, division, team name) is merged with the `teams` table you loaded, which has
the `team_id`. The page writes ten names with a footnote mark, such as `Indianapolis Colts*` and `Chicago Bears*†`
(see <ModuleLink to="cleaning/footnotes" />), while `teams` holds the clean names. The table rows come
from <ModuleLink to="extract-web/table-grid" />. Try the four values of `how` with the names as they are, then switch on
the cleaning.

<Lesson />

`indicator=True` adds a `_merge` column that says where each row came from: `both`, `left_only` or `right_only`.
With it, the loss is visible: ten page rows are `left_only` in a left merge. Without it, you have to count. The
cheapest check is the row count before and after: `32 rows in, 22 rows out` is the whole story. A left merge keeps
the rows, but a common next line, `dropna(subset=['team_id'])`, throws the same ten away again.

The right fix is not a different `how`. It is making the keys equal, here with the same cleaning rule the team names
already get: drop `[…]`, `*` and `†`. Then every `how` gives the same 32 matched rows. In SQL the picture is the same:
`JOIN` returns 22 rows and `LEFT JOIN` returns 32 with only 22 ids. SQL does not warn either, so count in both
places. Row counts are one of the checks in the chapter <ModuleLink to="quality" />.

<TryThis>

- Keep the names as they are and compare `inner` with `left`. Which of the rows out and the `left_only` count tells
  you that teams are missing, and which number do you only see if you know there should be 32?
- Switch to `outer` and filter to the unmatched rows. Why does the same team appear twice, once as `left_only`
  and once as `right_only`?
- Run the Python code with `left`, then add `merged = merged.dropna(subset=['team_id'])` before the print. Which
  row count does it print, and which `how` does that match?
- Add `assert len(merged) == len(conferences_df), 'rows lost in the merge'` after the merge. For which `how` and
  cleaning setting does it stop the script? Does `validate='one_to_one'` stop it too, or does it check something
  else?

</TryThis>

The keys decide what a merge keeps, so check them before you merge. What identifies a row, and is it the same on both
sides? That is the next module, <ModuleLink to="shaping/keys" />, and the one after it covers what happens when a
key appears twice: <ModuleLink to="shaping/dedupe" />.

**Takeaway:** a merge that does not match drops or blanks rows without an error, and `inner` is the default. Make the
keys equal first, compare the row counts before and after, and use `indicator=True` when you want to see the rows
that found no partner.
