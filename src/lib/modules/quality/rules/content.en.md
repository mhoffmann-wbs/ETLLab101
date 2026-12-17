<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A pipeline that runs every day will one day meet a page it was not written for. Most of the time nothing crashes:
the run ends as usual and the tables hold wrong data. The earlier chapters are full of such bugs. A **validation
rule**, or check, is a statement that must be true of the data, tested on every batch before it is loaded. When a
check fails, you know before anyone reads the tables.

Checks come in two kinds. A **row check** looks at one row at a time: is the value there (not null), is it one of
the allowed values, is it in a plausible range? A **table check** looks at the batch as a whole: does it have the
number of rows it should, does a sum or an average look right?

Below are six runs of the real pipeline. Each is the Explorer's reference pipeline with one setting changed, run on
the day its bug shows; one run has no bug. Pick a run and see what the five checks say about the rows it would load.

<Lesson />

Every bug is caught by at least one check, but almost every bug by a different one. Two results deserve a closer
look. When the teams table is not found, the three row checks pass: they look at 0 rows, and "every row is fine" is
true when there are none. Only the row count notices. And when "League championships (6)" is read as 0, every single
value is plausible, since 0 is in the range and some teams really have never won. Only the sum gives it away: 32
teams without one league title between them cannot be right.

So you need both kinds. Checks also cost something: a check that fires on a good day trains everyone to ignore it.
A check for a missing stadium fails for all 32 teams on every day up to 2024-09-01, because the
infoboxes had no stadium row then. That is true, and after the first week nobody reads it.

<TryThis>

- Before you pick a run, guess which check catches its bug. Then fill the matrix and compare.
- Pick "Teams table found by its caption". How many rows did the not-null check look at? Why is "pass" the wrong
  word for that?
- Pick the run that reads "League championships (6)" as 0. All 32 values are between 0 and 50. In the Python panel,
  change the range to `between(1, 50)` and run it. Then pick "No bug", make the same change and run it: how many
  false alarms does the stricter range raise on a good day?
- Which bug is caught by two checks? Would you drop the second one?

</TryThis>

What a failing check should do (only report it, keep the row out of the load, or stop the run) is the topic of
the next module, <ModuleLink to="quality/quarantine" />. The Explorer's Validate node has eight such rules, each with that choice. Where these bugs come
from is in <ModuleLink to="extract-web/html-selectors" />, <ModuleLink to="extract-web/text-pitfalls" /> and <ModuleLink to="cleaning/missing-values" />.

**Takeaway:** a pipeline needs checks on its rows and checks on the batch as a whole. Row checks pass on an empty
batch, and only a table check sees a batch of plausible values that is wrong as a whole. Keep the checks that
fail only when something is wrong.
