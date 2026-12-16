<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Once the footnote markers are gone (see <ModuleLink to="cleaning/footnotes" />), the "Founded" cell of a team infobox
still is not a number. It is text like `October 28, 1959 ; 67 years ago ( 1959-10-28 )`. The target column
`established_year` has to be an integer. Between the text and the integer sits one pandas call, and there are
several obvious ones. They differ less in what they return than in **how they fail**.

Below are all 32 teams from the page snapshot of 2026-12-01. Switch the parser and watch the summary and the table.

<Lesson />

Go through them from the top. `astype(int)` raises a `ValueError` on the very first row. That is the best outcome:
the run stops and you look. `to_numeric(errors='coerce')` is the opposite. `coerce` means "make anything that does
not fit into NaN", and nothing here is a plain number, so you get a column of 32 NaN. No error, and the dtype is
`float64`, because NaN is a float.

The first number is the day of the month for 30 teams: 28 for the Bills, 16 for the Patriots. Only the Lions
(`1928`) and the Cardinals (`1898`) start with a year. Every value is a valid integer, so nothing fails and the
column looks fine. Only a range check (1890 to 2026) shows that 30 values are wrong. Four digits in a row is a
pattern that says what you mean, and it gives all 32 years.

`to_datetime` is the natural choice if you want a date. It reads the text before the `;` and infers **one** format
from the first value, month name, day, year. The year-only cells do not fit that format, so the Lions and the
Cardinals become `NaT` (the date version of NaN). With `format='mixed'` pandas would accept them and turn `1928`
into `1928-01-01`, a day the page never claimed.

The "67 years ago" is computed when the page is rendered, so the text changes every year although the fact does not.
Keep the parsed year, never the text.

<TryThis>

- Pick _first number_ and read the table. Which two teams are right, and why those? Then pick _four digits_: what
  is the difference in the highlighted part?
- In the Python code of _to_datetime_, add `, format='mixed'` inside `pd.to_datetime(…)` and run it. Do the Lions
  and the Cardinals get a date now? Is it a date the page stated?
- Pick _to_numeric_, then add `print(df['established'].isna().sum())` at the end of the code and run it. How many
  values turned into NaN without an error?
- In the _first number_ code, change the regex to `(\d{4})` and run it. Which of the two parsers did you just
  rebuild?

</TryThis>

Out of range is a different failure from missing: the value exists and is valid, just wrong. Missing values and what
to do with them are the next step: <ModuleLink to="cleaning/missing-values" />.

**Takeaway:** coerce with a pattern that says what you mean. Count what turned into NaN or NaT, range-check the
result, and prefer a loud failure to a silent NaN.
