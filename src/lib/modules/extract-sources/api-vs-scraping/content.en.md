<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

In chapter 1 you scraped the **rendered** page. Your code found "Owner(s)" and "Head coach" by their display
labels, and editors rename display labels. Wikipedia also has an API that returns the page's **source**, the
wikitext. There the infobox is a template call with named parameters: `| owner = [[Robert Kraft]]`,
`| coach = Mike Vrabel`.

Parameter names are part of the template's contract, so they change far less often than labels. The API has its own
costs. The values are raw markup (`[[links]]`, `<ref>` footnotes, `{{templates}}`) that you must clean. Templates
get renamed too. And you now depend on one more format. The lesson shows the same infobox both ways on three days.

<Lesson />

A cross-and-dashed-outline marks what changed since the previous day. The wikitext is split at the top-level `|`
only: a `|` inside `{{ }}` or `[[ ]]` belongs to the value. That is why the parser counts the nesting depth.

<TryThis>

- Select 2019 and read the first message. The notebook finds no infobox in the HTML, but the API has it. Why? What
  is missing from the 2019 HTML that the notebook looks for?
- Compare 2024 and 2026. Which names changed on the HTML side, and which on the API side? Which one does your
  extraction code break on?
- Switch to **raw** on 2019 and look at `colors`. What would you have to clean? Then switch to **cleaned** and check
  what is left.
- When would you still scrape? Think of data that is not in any template parameter.

</TryThis>

The notebook scrapes, so it carries a label list and a drift warning. With the API you would carry a small
cleaner instead, and a check for the template name. The parser here is only a few lines; for real work a library
such as `mwparserfromhell` is safer. Cleaning values is chapter 3, Transform: cleaning.

**Takeaway:** scraping reads what the reader sees, the API reads what the editor wrote. Neither is free: pick the one
whose changes you can live with, and check for the change you cannot.
