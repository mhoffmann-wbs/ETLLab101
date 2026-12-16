<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Every NFL team page on Wikipedia has an **infobox** on the right: a list of rows, each with a **label** and a
**value**. “Head coach” → “Jerod Mayo”. Your code does not know where a value sits. It only knows the label, so it
keeps a mapping from labels to fields: “Head coach” fills `head_coach`, “Colors” fills `colors`.

The labels are not stable. Wikipedia editors rename them. “Team colors” became “Colors”, and “Owner(s)” became
“Owners”. Code written against today's page then finds nothing on an older page. It does not crash. The field just
stays `None`, and nobody notices until a report has empty columns. Two things help: an **alias list** with every
label a field has ever had, and a **drift warning** that lists the labels your mapping does not know.

The lesson uses the page of the New England Patriots, as saved copies (snapshots) from 2024 and 2026. _Today's
labels_ is a mapping written against the 2026 page.

<Lesson />

The record on the right is what extraction code with this mapping returns for the page. Wherever the mapping fails,
there is no error, only a `None`.

<TryThis>

- Choose 2024 with _today's labels_. Which fields are `None`, and which unknown labels explain `colors` and
  `owner`?
- Switch to the _alias list_. `colors` and `owner` are filled now. Which field is still `None`, and why can no alias
  fix it? Look for a row with “Founded” or “Established” in the list on the left.
- Choose 2026. Both label sets give the same record. Three labels are still unknown. Would you map any of them to a
  field?
- Look at `owner` on 2026. The value is not just a name. Cleaning it up is a job for the transform step, in <ModuleLink to="cleaning" />.

</TryThis>

In code, the alias list is a dict from each field to all of its labels, and the drift warning is a list of the labels
that matched no field, collected while reading. An alias list fixes a **renamed** label. It cannot fix a **missing**
one: on the 2024 page, “Established November 16, 1959” sits in a full-width row without a label, so there is nothing
to look up. That needs different code. The warning is cheap and it is the part you can automate: if a page brings new
unknown labels, you want to hear about it before the table is loaded. The page's source has names that change far
less often than labels: <ModuleLink to="extract-sources/api-vs-scraping" />.

**Takeaway:** map labels to fields with an alias list, because labels drift. Log every label you do not know. A
renamed label then shows up as a warning instead of a silent `None`.
