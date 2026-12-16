<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A table cell can be empty for two very different reasons. `0` says “none”: the team won no title. `NULL` says
“unknown”: nobody told us. When the page leaves out a number, your pipeline has to pick one of the two, and a
default is a claim about the data.

A common first version picks `0` for everything it cannot read. The data is the league row of the Championships section in
the infobox of each of the 32 teams, on two days. The pattern comes from <ModuleLink to="extract-web/text-pitfalls" />:
it reads `League championships: 6`, with a colon. On 2026-12-01 that works, and the page simply has no row for a
title a team never won (Bengals, Texans, Jaguars, Falcons, Panthers). On 2022-09-01 the count was written in
brackets, `League championships (6)`, and the pattern reads none of the 32 rows. Switch the day and the default
and watch the teams, the totals and the Patriots.

<Lesson />

Two different things are missing here. A team without a row did not win the title, so 0 is true, but that is an
assumption about how this page is written, not something the data says. A row the pattern cannot read is a real
unknown. The third policy keeps them apart. On 2022-09-01 it reads nothing and every value is `NULL`, which fails
loudly: `COUNT(league_championships)` is 0 and `SUM` is `NULL`. The default `0` instead stores 32 zeros, the
Patriots with six Super Bowls get 0, and nothing fails.

`NULL` has its own rules in SQL. `COUNT(*)` counts rows, `COUNT(column)` counts the rows that are not `NULL`, and
`SUM` and `AVG` skip `NULL`. A `SUM` over nothing but `NULL`s is `NULL`, not 0. That is why `AVG` on 2026-12-01 with
the NULL policy is 4.11: it divides by the 27 known teams, not by 32. In pandas, the `Int64` type keeps whole numbers
with `<NA>` for the missing ones. There `sum()` of an all-missing column is 0, not `NA` like SQL, while `mean()`
stays `<NA>`.

<TryThis>

- Keep 2022-09-01 and the policy _0 (the usual default)_. Look at the Patriots in the first row. What would you see in
  your target table, and would any check notice?
- Switch the policy to _NULL_ and run the SQL. Which of `teams`, `known`, `total` and `average` tell you that
  something is wrong?
- Pick 2026-12-01 and compare _NULL_ with _no row → 0_. The total is the same. Why is the average different?
  Then try `AVG(COALESCE(league_championships, 0))` in the SQL panel.
- In the Python code, change `sum()` to `sum(min_count=1)` with the policy _NULL_ on 2022-09-01. What does it print
  now, and which SQL result does that match?

</TryThis>

Whether a missing value is 0 or unknown is a decision about the source, so make it where you know the source, and
write it down. A wrong default does not fail: it hides a broken extraction behind plausible numbers. Checks that
catch a silent zero, such as a count of the known values, are covered in the chapter <ModuleLink to="quality" />.
Names can be wrong in a different way: they change over time. That is the next
module, <ModuleLink to="cleaning/renames" />.

**Takeaway:** 0 means “none”, `NULL` means “unknown”. Choose the default for each kind of missing value on
purpose, because `COUNT`, `SUM` and `AVG` treat them differently, and a silent zero is harder to find than a `NULL`.
