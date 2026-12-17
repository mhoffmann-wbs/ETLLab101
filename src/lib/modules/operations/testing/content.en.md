<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

The checks in chapter 6 look at the data of a run while it runs. Tests look at the code before it runs: you change
the extractor, and the tests tell you whether it still does what it did. A pipeline has three kinds of them.

- A **unit test** runs one function on a small input that someone wrote by hand, in the shape of the real thing, and
  compares the output with the expected one: this piece of an infobox must give 6 league titles. It is fast and needs
  no network, but it only covers the cases someone thought of.
- A **golden test** (also called a snapshot test) runs the whole extraction on saved pages and compares every row with
  a saved output, the golden file. It covers every case those pages contain, including the ones nobody thought of.
- A **data test** is a validation rule on the rows of a real run (see <ModuleLink to="quality/rules" />). It runs in
  production, on the page as it is today.

Below are seven changes to the code: a refactoring that should change nothing, and six real bugs, each the reference
pipeline with one setting changed. The saved pages are the snapshot days. The run in production is 2026-12-01.

<Lesson />

Each bug fails the unit test written for it. The bug that finds the teams table by its caption also fails two other
tests, because their tables have no caption either. The refactoring fails nothing, which is the other half of a test's
job: it must not fail when nothing is wrong.

The golden tests on the four older days catch five of the six bugs, without a single case written by hand. They miss
the glued text. The older pages write the count in parentheses inside the bold text, "League championships (6)", so
nothing is glued to it. Only the page of 2026 has "Super Bowl championships: 6" followed by the years, and that page
was not saved. A golden test also fails when the output changes on purpose. Then you look at the difference, and if
the new output is right, you save it as the new golden file.

The data tests on the run of 2026 catch only two bugs: the glued text (10 teams with five-digit title counts) and the
names that keep their `*` or `†`. Those 10 teams' pages are not found, so they have no founding year, stadium or coach. The
other four bugs do no harm on today's page, so no rule fails. They break the older pages, and they would break a rebuild
from those pages (see <ModuleLink to="operations/backfill" />).

What no test on saved pages can see is the page of tomorrow. Unit and golden tests pin what the code does on the pages
you have. When the source changes, only the checks on the data of the run notice, together with a comparison of the
page's shape (see <ModuleLink to="quality/schema-drift" />). So save the pages a failure came from, and add them to the
golden tests: every incident becomes a test.

<TryThis>

- Select the glued text. Which test catches it before production? Switch off the unit test written for it. Which
  test is left, and when does it fail?
- Save the page of 2026 too. Which bug does the golden test catch now? Is that test still a test of the past?
- Keep only the page of 2024. Which bugs get through every test?
- Select the caption bug and open the HTML of the unit tests that fail. Why do three fail?
- In the Python panel, the unit test for the glued text runs on its own. Write a second test for "League championships
  (6)" and run both.

</TryThis>

**Takeaway:** write unit tests for the cases you know, golden tests on saved pages for the cases you don't, and keep
the data tests running in production for the pages you don't have yet. Every page that broke the pipeline belongs in
the saved pages.
