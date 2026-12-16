<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A pipeline does not run once. It runs every day, it runs again after a crash, and sometimes somebody starts it
twice by accident. So ask one question of every pipeline: what happens when it runs again on the same input?

A pipeline is **idempotent** when the answer is “nothing”. After the second run the target looks exactly like it did
after the first. Whether yours is depends mostly on how the last step, the load, writes its rows.

The pipeline below collects facts about the 32 teams of the National Football League (NFL) from Wikipedia: the NFL
page, which lists the teams, and one page per team. It writes them into four tables: `teams` (one row per team, each
with a `team_id` that the database numbers), `conferences` and `championships` (one row per team each), and
`personnel` (owner, head coach and general manager, with the date they were read). Its steps are explained in <ModuleLink to="pipelines/what-is-etl" />. Here it reads saved copies of the pages from 2026-12-01, again and again,
into the same database. You choose how it loads:

- **append**: a plain `INSERT` for every row, on every run.
- **replace**: delete all rows, then insert them again.
- **upsert**: insert a team, or update it if a team with that name is already there. `personnel` is a history of
  who ran the team when, so it is not updated in place. It gets a new row, either on every run or only when
  something changed.

Press **Run the pipeline** a few times and read the table. A cell that changed from the run before is outlined and
shows what changed.

<Lesson />

The verdict only looks at what the tables contain. The last strategy is the one that passes: the same 32 teams with
the same ids, run after run.

<TryThis>

- Choose **append** and run it twice. What happens in run 2? Is any data in the tables wrong afterwards?
- Choose **replace** and run it three times. The counts look fine. What else changed, and who would notice?
- Choose **upsert (personnel appended)** and run it three times. No run fails. Why is this the most dangerous
  strategy of the four?
- Which strategy can you run as often as you like? Check it with the Python example too.

</TryThis>

Load strategies have more to them than fits here: which column identifies a row, how to keep history, and what to do
when a run stops halfway. <ModuleLink to="load" /> comes back to them.

**Takeaway:** a pipeline that is safe to run again is a pipeline you can retry, schedule and restart without fear.
Make every write say “make it so” instead of “add this”, and then run it twice to prove it.
