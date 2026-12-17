<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A check tells you that something is wrong (see <ModuleLink to="quality/rules" />). The pipeline still has to decide
what to do with the rows that fail. There are three answers:

- **warn**: report the failure and load the rows anyway.
- **quarantine**: keep the failing rows out of the load and put them on a **dead-letter list**, a table or file that
  records each row with the rule it broke and the day. Everything else loads.
- **stop**: load nothing on this day.

Below, the run of 2026-12-01 reads the championship rows as glued text, so the Patriots' "6 (2001, …)" becomes 62001
(see <ModuleLink to="extract-web/text-pitfalls" />). Ten of the 32 rows fail the range check. You choose what the
check does and whether the tables are empty before the run or hold the run of 2024-09-01.

<Lesson />

Each choice leaves a different kind of damage. **Warn** puts 62001 into the table, and everyone who reads it sees it:
a warning only helps if someone acts on it. **Stop** loads nothing wrong, but nothing right either. On empty tables
the target stays empty. Over 2024 the day is simply lost, with 22 correct championship rows and the Patriots' new
head coach, Mike Vrabel, who joined in 2025.

**Quarantine** sits in between. The other 22 rows and the other three tables load. The ten held rows are missing
on empty tables. Over 2024 they keep their old values: nine are still right, but the Seahawks show 1 league title
instead of 2, because they won another one in February 2026. Quarantine swaps a wrong value for an old one, and the
dead-letter list says which rows are old.

That list is also your work queue. Once you have fixed the extractor, you run the day again. That is safe because the
load is an upsert and `personnel` only gets changed rows (see <ModuleLink to="pipelines/idempotency" />). One more
thing to know: if a check holds back a row of `teams`, the team's rows in the other tables cannot load either,
because their foreign key points to it. The pipeline here holds back all of them.

<TryThis>

- On empty tables, run each of the three actions. Which one leaves the target wrong, which incomplete, which empty?
- Switch to "after 2024-09-01" and quarantine. Which of the ten values is out of date, and why can the check not
  tell?
- Stop over 2024-09-01. Who is the Patriots' head coach in the target now? How many rows of `personnel` did the day
  lose?
- After any run, press **Fix the extractor and replay**. Are the ten counts right afterwards, whatever you chose
  before?
- In the Python panel, set `ACTION` to each value. Where does a quarantined row go, and what does the file record
  about it?

</TryThis>

The Explorer's Validate node offers the same three choices for each of its rules. The preset "62001 championships"
starts with this run set to warn.

**Takeaway:** decide for each check what a failure costs. Stop when a wrong value is worse than no new data,
quarantine when the other rows can stand on their own, and warn only for things that are fine to load. Keep what you
hold back, with its reason, so you can load it again after the fix.
