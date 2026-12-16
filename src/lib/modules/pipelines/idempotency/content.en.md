<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

A pipeline does not run once. It runs every day, it runs again after a crash, and sometimes somebody starts it
twice by accident. So ask one question of every pipeline: what happens when it runs again on the same input?

A pipeline is **idempotent** when the answer is "nothing". After the second run the target looks exactly like it did
after the first. Whether yours is depends mostly on how the load stage writes: plain `INSERT`s, delete and re-insert,
or an upsert.

Below, the real pipeline runs on the snapshot of 2026-12-01, again and again into the same empty database. Pick a
strategy, press **Run the pipeline** a few times, and read the table. A cell that changed from the run before is
outlined and shows what changed.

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

The notebook's load is the last strategy: it upserts the teams and inserts a personnel row only when the coach or the
management changed. Chapter 5 (Load) goes deep on this: upserts, keys, transactions and what to do when a run stops
halfway.

**Takeaway:** a pipeline that is safe to run again is a pipeline you can retry, schedule and restart without fear.
Make every write say "make it so" instead of "add this", and then run it twice to prove it.
