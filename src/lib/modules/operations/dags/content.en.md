<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Until now the pipeline was one function that runs from the first request to the last statement. A **scheduler**,
the tool that runs pipelines on time (Airflow, Dagster and Prefect are well-known ones), sees it as **tasks** with
**dependencies**: "load the child tables only after `teams` is loaded". Tasks and dependencies form a **DAG**, a
directed acyclic graph. Directed, because each edge says "first this, then that". Acyclic, because no task can end
up waiting for itself, so there is always an order in which every task comes after the ones it needs.

The scheduler starts a task once everything it needs has succeeded. When a task fails, the tasks that depend on it
are not run, and the scheduler marks them "upstream failed". Everything else goes on.

Below is the NFL pipeline as ten tasks. What each one costs (requests, time, statements) was measured on a real run
of 2026-12-01 into empty tables.

<Lesson />

When `load_personnel` fails, the other two child loads still run, because they do not depend on it. Rerunning
everything would download all 33 pages again and send 130 statements; rerunning only what did not succeed sends the
32 statements of `personnel` and nothing else. When `fetch_teams` fails, seven tasks are skipped, and even the
smaller rerun has to download the 32 team pages.

The smaller rerun has two conditions. The tasks that succeeded must have saved their output, the pages and the
extracted rows, where the rerun can read it. And a task that runs twice must not do its work twice: a load that
appends every row again would double the table (see <ModuleLink to="pipelines/idempotency" />). Until the rerun
succeeds, the tables are also from different days: `teams` is new, `personnel` is old (see <ModuleLink to="load/transactions" />).

The graph also shows what may run at the same time: the three child loads depend only on `load_teams`, not on each
other. A scheduler can also retry a failed task a few times on its own before it gives up, the
way <ModuleLink to="extract-web/http-requests" /> retries a single request.

<TryThis>

- Make `fetch_teams` fail. Which tasks still succeed? What does each kind of rerun cost?
- Make `load_teams` fail, then `load_personnel` instead. Why are the other child loads skipped in one case and not in
  the other?
- Make two of the three child loads fail. Which tasks run again, and could they run at the same time?
- In the Python panel, let `fetch_nfl` depend on `validate` and run it. What does `graphlib` say about that graph?

</TryThis>

**Takeaway:** split a pipeline into tasks with explicit dependencies. A failure then stops only what depends on it,
and a rerun can start where the run broke, as long as each task saves its output and can safely run twice.
