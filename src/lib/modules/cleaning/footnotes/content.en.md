<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

In the browser, the owner of the Miami Dolphins reads `Stephen Ross[8]`, with the `[8]` as a small raised footnote
marker. 18 of the 32 NFL team pages have such markers in the Owner(s) cell of the infobox, and 4 of them have a letter
note like `[a]` instead of a number. They are not part of the owner's name, so they have to go before the value lands
in the `owner` column.

You write the obvious regex, `\[\d+\]`, the marker as you see it. Run it over the extracted text and it removes
**nothing**. The extraction from <ModuleLink to="extract-web/text-pitfalls" /> uses `get_text(' ', strip=True)`, which
puts a space between every text piece. The marker is a few pieces (`[`, `8`, `]`), so it arrives as `[ 8 ]`.

<Lesson />

Each step fixes one thing and shows the next. Allowing spaces inside the brackets, `\[\s*\d+\s*\]`, cleans 15 rows.
The 4 letter notes stay because `\d` only matches digits. `\[\s*\w+\s*\]` takes all 18, but the space in front of each
marker stays behind: `'Stephen Ross '` is not `'Stephen Ross'`. A join on the team's owner or a comparison would
miss it, and you cannot see the difference in a table. The tidy-up (remove the space before commas, then strip)
fixes the trailing spaces, and it also fixes two rows that never had a marker, the Bills and the Patriots, where
the extracted text has a space before the comma (`Kraft , Chairman`).

There is a way without regexes. The HTML already marks every footnote as a `<sup>` tag. Drop those tags before you
call `get_text` and you get exactly the same 32 values as pattern three plus the tidy-up, and in these cells every
`<sup>` is a marker. The regex is the fix when all you have is text, as when you read a column from a CSV file. The
tags are the better fix when you still have the HTML.

<TryThis>

- Keep `\[\d+\]` and compare the owner column with what you see in the browser. Why does the pattern find nothing,
  even though the markers are right there?
- Switch to `\[\s*\d+\s*\]` and find the 4 rows that keep a marker. What do they have in common? Which regex
  fixes them?
- Use `\[\s*\w+\s*\]` without the tidy-up. Which part of the output shows the trailing space? Turn the tidy-up on
  and compare.
- In the Python code, add `'Buffalo Bills'` to `TEAMS` and run it with the tidy-up on and off. Then count the
  leftovers with `df['owner_clean'].str.contains(r'\[', regex=True).sum()`.
- Replace the regex step: in `owner_cell`, call `for sup in td.find_all('sup'): sup.decompose()` before
  `get_text` (put the `td = th.find_next_sibling('td')` on its own line first). Do you get the same values as
  pattern three with the tidy-up?

</TryThis>

Cleaning like this has to be checked, not trusted. Counting the rows that still contain a `[` is a cheap check. The
chapter on <ModuleLink to="quality" /> builds such checks. The next cleaning step is the values themselves, which are
still text: <ModuleLink to="cleaning/type-coercion" />.

**Takeaway:** write a cleaning regex against the text you extracted, not the text you see in the browser. Count
what is left afterwards, and prefer dropping the `<sup>` tags in the HTML when you still have it.
