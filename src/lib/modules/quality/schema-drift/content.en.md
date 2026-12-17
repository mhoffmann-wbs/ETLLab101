<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Your pipeline was written against the page as it looked on one day. The people who edit the page do not know about
your pipeline: they rename a column, add a caption, move a value to a new label. That is **schema drift**, and it
rarely breaks a run loudly. Usually the extractor just finds less, or finds the wrong thing.

You can notice drift in two places. Before the extraction, you can save a **fingerprint** of the source after each
run: the parts of the page your code depends on, such as a table's caption and header names, or the labels of an
infobox. The next run computes the fingerprint again and compares. After the extraction, you can keep a **profile** of
the output, for example how many values of each column are NULL, and compare that too.

Below are the five snapshot days of the NFL pages. Pick a step from one day to the next and tick what your extractor
relies on. A change in a ticked part is an alarm, a change anywhere else is a note.

<Lesson />

From 2019 to 2020 nothing about the shape changed, although head coaches and mascots did: a fingerprint of the
shape stays quiet when only the content changes. From 2020 to 2022 the infoboxes got the `infobox-header` class. An
extractor that finds the infobox by that class found nothing before: the Explorer's preset "Markup drift" shows it. In 2024 the table gained a caption and a Conference column, and "First season" and "Head coach" got a line break
(`&lt;br&gt;`) instead of the space, so their text reads "firstseason" and "headcoach". In 2026 the
caption says "teams" instead of "clubs", the Club column became Team, and the infoboxes swapped "Team colors" and
"Owner(s)" for "Colors", "Owner" and "Owners".

The pipeline in the profile copes with all of it, because it finds the table by its header names and knows every label
a field has had. Its output even gets better: from 2024 to 2026, four columns go from 32 NULLs to none. An alarm
means "look at this", not "this is broken". The two signals together tell you more: the shape changed and the output
got worse, so stop and fix; the shape changed and the output held, so update the saved fingerprint and go on.

<TryThis>

- Step through the four steps with the default boxes. Which step is quiet in both the shape and the output?
- Tick "the table's caption", the part a pipeline built for today's page relies on. On which steps does it raise an
  alarm? The Explorer's preset "Built for today's page" shows what happens to that pipeline on those days.
- On 2024 → 2026 the labels raise an alarm. Which output columns got worse, and which better?
- Set the threshold to 1 row and pick 2019 → 2020. Two columns are flagged. Is that drift, or the news of one season?
- In the Python panel, the old fingerprint is a dictionary saved after the last run. Untick a box and run it again:
  what changes in the output?

</TryThis>

Where the extractor's robustness comes from is in <ModuleLink to="extract-web/html-selectors" /> (finding a table
by its header names) and the label aliases in <ModuleLink to="extract-web/infobox-labels" />.

**Takeaway:** save a fingerprint of the parts of the source your code relies on, and a profile of what it produced,
and compare both on every run. Alarm on the parts you rely on, note the rest, and read the output before you decide:
not every change in the source is a break.
