<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Every NFL team page on Wikipedia has an infobox, the box of facts on the right. **Scraping** reads it from the
**rendered** page, the HTML a browser shows: your code finds the box by its markup and the values by their display
labels, such as “Owner(s)” or “Head coach”. Editors rename display labels (see <ModuleLink to="extract-web/infobox-labels" />). Wikipedia also has an API that returns the page's **source**, the
wikitext. There the infobox is a template call with named parameters: `| owner = [[Robert Kraft]]`,
`| coach = Mike Vrabel`.

Parameter names are part of the template's contract, so they change far less often than labels. The API has its own
costs. The values are raw markup (`[[links]]`, `<ref>` footnotes, `{{templates}}`) that you must clean. Templates
get renamed too. And you now depend on one more format. The lesson shows the Patriots' infobox both ways, on saved
copies (snapshots) from three days between 2019 and 2026.

<Lesson />

A cross-and-dashed-outline marks what changed since the previous day. The wikitext is split at the top-level `|`
only: a `|` inside `{{ }}` or `[[ ]]` belongs to the value. That is why the parser counts the nesting depth.

<TryThis>

- Select 2019 and read the first message. A scraper that finds the infobox by its markup looks for a header cell with
  the class `infobox-header` and the text “Personnel”. On the 2019 HTML it finds nothing, but the API has the
  infobox. What is missing from the 2019 HTML?
- Compare 2024 and 2026. Which names changed on the HTML side, and which on the API side? Which one does your
  extraction code break on?
- Switch to **raw** on 2019 and look at `colors`. What would you have to clean? Then switch to **cleaned** and check
  what is left.
- When would you still scrape? Think of data that is not in any template parameter.

</TryThis>

A scraper carries a label list and a drift warning. With the API you carry a small cleaner instead, and a check for
the template name. The parser here is only a few lines; for real work a library such as `mwparserfromhell` is safer.
Cleaning values in depth is the topic of <ModuleLink to="cleaning" />.

**Takeaway:** scraping reads what the reader sees, the API reads what the editor wrote. Neither is free: pick the one
whose changes you can live with, and check for the change you cannot.
