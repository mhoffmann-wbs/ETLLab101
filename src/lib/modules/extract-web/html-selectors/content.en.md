<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

The Wikipedia page of the National Football League (NFL) has a table of its 32 teams, each with its conference and
division. Before you can read that table, you have to find it in the page's HTML. A **selector** is the rule your code
uses to find it, such as “the table whose caption says …”. Every selector is a guess about the page's markup, and
pages change.

An obvious guess is the table's caption, “National Football League teams”: `soup.find('caption', string=re.compile(…))`
finds the caption, and `find_parent('table')` goes up to its table. On the page as it was on 2026-12-01, that works.
On the four older versions below, `find` returns `None`, and you get 0 teams.

Below are three selectors and five saved copies (snapshots) of the page, from 2019 to 2026. The strip shows where each
selector finds the table. The source view shows what the page actually contains.

<Lesson />

The first two selectors depend on the **wording** of a caption. In 2019, 2020 and 2022 the table has no caption at
all, and in 2024 it says “clubs” instead of “teams”. The third selector depends on what the table **means**: its
header row names a division and a team (or a club). That has stayed true on all five days, even though the first
column changed from Division to Conference.

<TryThis>

- Pick **Exact caption** and click through the five days. On which days does it find the table? What does the page
  contain on the others?
- Pick **Wider caption**. Which day does it rescue, and why not 2019?
- Pick **Header names** and look at the headers on 2019. Why does the selector strip “[57]” from them first?
- Name a change that would break the header selector one day. Which part of the selector would it hit? (A renamed
  column, for example: if “Club” became “Franchise”, no header row would have a team or a club.)

</TryThis>

A selector that finds nothing often does not stop the run: `None` flows on, and the job quietly loads 0 teams. A good
selector uses what a table must always contain to be that table. Even so, check right after extraction that you got
what you expect, such as 32 rows. Once the table is found, reading its rows has a trap of its own: <ModuleLink to="extract-web/table-grid" />.

**Takeaway:** a selector is a guess about markup. Prefer what the table means (its header names) over how it is
decorated (a caption's exact wording), and expect that one day it will still fail.
