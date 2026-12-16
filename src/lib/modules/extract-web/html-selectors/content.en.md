<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

Before you can read the teams table, you have to find it in the page. A selector is a guess about the page's
markup, and pages change. The notebook guesses that the table has a caption, "National Football League teams":
`soup.find('caption', string=re.compile(…))`, then `find_parent('table')`. That is true for the latest snapshot. On
the other four days, `find` returns `None`, and the notebook loads 0 teams.

Below are three selectors and five snapshots of the page, from 2019 to 2026. The strip shows where each selector
finds the table. The source view shows what the page actually contains.

<Lesson />

The first two selectors depend on the **wording** of a caption. In 2019, 2020 and 2022 the table has no caption at
all, and in 2024 it says "clubs" instead of "teams". The third selector depends on what the table **means**: its
header row names a division and a team (or a club). That has stayed true on all five days, even though the first
column changed from Division to Conference.

<TryThis>

- Pick **Notebook caption** and click through the five days. On which days does it find the table? What does the
  page contain on the others?
- Pick **Wider caption**. Which day does it rescue, and why not 2019?
- Pick **Header names** and look at the headers on 2019. Why does the selector strip "[57]" from them first?
- Name a change that would break the header selector one day. Which part of the selector would it hit? (A renamed
  column, for example: if "Club" became "Franchise", no header row would have a team or a club.)

</TryThis>

In the notebook, a selector that finds nothing does not stop the run: `None` flows on, and the pipeline loads 0
teams. A good selector uses what a table must always contain to be that table. Even so, check right after
extraction that you got what you expect, such as 32 rows.

**Takeaway:** a selector is a guess about markup. Prefer what the table means (its header names) over how it is
decorated (a caption's exact wording), and expect that one day it will still fail.
