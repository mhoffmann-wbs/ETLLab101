<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

The Wikipedia page of the New England Patriots, an American football team, has an infobox on the right, a box of
facts. One of its rows counts the team's Super Bowl titles. It looks like this: `Super Bowl championships:` in bold,
then `6`, a line break, then a link for each year, `2001`, `2003`, `2004` and so on, each followed by the game in
brackets.

Read that row with BeautifulSoup's `get_text(strip=True)` and the regex `Super Bowl championships\s*:\s*(\d+)`, the
obvious code, and the Patriots have **62001** championships. No team has that many. `get_text` walks all the text
pieces in the row, strips each one and **glues them together with nothing in between**. The pieces `6` and `2001`
sit in different tags, so on screen they are far apart. In the string they touch: `62001`. The regex then reads every
digit it finds.

<Lesson />

The fix is one argument: `get_text(' ', strip=True)`. The pieces get a space between them and the regex stops after
the 6. The text looks a bit odd now (`( XXXVI )`), but this pattern does not care.

<TryThis>

- Keep the separator at _none_. Which two pieces does the regex read its digits from? In which tags do they sit?
- Switch to _space_. Does anything else in the string look odd? Does it matter for this regex?
- Switch to _space-bar-space_. Why does the regex find nothing now? What does that say about writing a pattern
  against extracted text?
- Open the Python code. Replace the `li = …` line with
  `li = infobox.find('th', string='Owners').find_next_sibling('td')` and run it with no separator. How does the
  owners cell read when it is glued? (It is a link, a line break, another link and `, Chairman`.)

</TryThis>

The pieces carry meaning that plain text loses: a tag or a `<br>` is a boundary, and `get_text` only knows it if you
tell it. So choose the separator on purpose and look at the string before you write a regex against it. A range check
on the result (0 to 50 championships) is the second safety net. Checks like that get their own chapter: <ModuleLink to="quality" />.

**Takeaway:** text extraction throws away the structure of the HTML. Pick the separator on purpose, check the
extracted string, and let a range check catch what slips through.
