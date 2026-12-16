<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A pipeline can load its target in two ways. In a **batch**, it collects everything first, then processes and loads it
in one go, for example once a day. The target changes all at once, so it is always complete and consistent, but it is
only as new as the last run. In a **stream**, it processes each record as soon as it arrives. The target is fresh,
but while the stream runs, a reader sees a partial picture.

A crawl shows the difference. Take a pipeline that collects facts about the 32 teams of the National Football League
(NFL) from Wikipedia. It fetches the NFL page, which lists the teams, and then each team's own page, one after
another, and loads one row per team into a `teams` table. Each page arrives at a known time. The times are
simulated, with a polite pause of 100 ms before every request (<ModuleLink to="extract-web/polite-scraping" />
explains why). Move the slider and compare the two `teams` tables at time t.

<Lesson />

The crawl is over after 12.4 s. Until then, the batch table is empty and the streaming table grows. At 6.2 s,
streaming holds 15 of the 32 teams and batch holds none. At 9 s it is 23 against 0. Neither table is wrong: they
answer different questions. Streaming says “what do we know so far?”, batch says “what was the last complete state?”.

<TryThis>

- Stop the slider at 6.2 s. What does a report on the streaming table show, and is it wrong? What would it show on
  the batch table?
- At what time does the batch table first show the New England Patriots? When does the streaming table show them?
- You need a weekly report of all head coaches. Which mode do you pick, and why?
- A streaming pipeline runs forever and gets records one by one. What does it need that a batch never does? Think
  about the order of records, about the same record arriving twice, and about what happens when it crashes.

</TryThis>

For this data, batch is the natural choice. The infobox of a team page, the box of facts on the right, changes a few
times a season, so one run a day is plenty. Streaming sources exist, though: Wikimedia publishes every edit to its
wikis as a live event stream, called EventStreams (the `recentchange` stream). That is what the source of a streaming
pipeline looks like: events that keep coming, with no “last page”. Run the Python code to see the same contrast with
a generator: it loads 4 teams one by one, then once at the end.

**Takeaway:** batch loads everything at once and is consistent but old. Streaming loads each record when it arrives
and is fresh but partial while it runs. Pick the mode that fits how fast the data changes and how fresh the readers
need it.
