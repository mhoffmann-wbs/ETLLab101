<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

A pipeline that reads web pages starts every page with a request, and the answer comes with a **status code**. That
number tells your code what to do next. 200: read the page. 403: the server does not accept who you are. Wikipedia,
for example, blocks the default User-Agent of Python's `requests` library (the name your code sends with every
request), so asking again gives the same answer. 404: there is no such page. 429, 500, 502 and 503 are about timing:
the server is busy or in trouble, so wait and try again. A timeout means no answer came in time.

The lesson below sends one request for the Wikipedia page of the New England Patriots, an American football team, to
a server you can break. The page itself is a saved copy (a snapshot) of the real one. The failures are simulated,
because a saved page never fails.

<Lesson />

The light segments are time spent waiting: a polite 100 ms before every request (<ModuleLink to="extract-web/polite-scraping" /> explains why), and before a retry the backoff (or the server's `Retry-After`,
which wins). The solid segments are the requests. The last answer decides the row that is marked in the table. The
Python code runs the same loop with `requests`. The saved pages never answer 429 or 503, so there the loop succeeds on
its first try. Only the lesson above simulates the failures.

<TryThis>

- Keep the **default** User-Agent and set **Retries** to 3. Does the number of attempts change? Why is a retry
  wasted on a 403 but not on a 429?
- Choose the **busy** server with 3 retries and doubling backoff. How many attempts does it take, and how long does
  the run take in total? Set **Retries** to 1. What happens now?
- Choose **sends Retry-After**. The run takes much longer than with the busy server. Why is that slower, but still
  the right thing to do?
- Choose the **slow** server and set the **Timeout** to _none_. How long does the run wait? Then set it back to
  15 s: what does the timeout cost, and what does it save?

</TryThis>

Put this loop into one function that every part of your code uses to fetch a page. Then the User-Agent, the timeout
and the retries live in one place. Retries with backoff are what keep a long run alive: a job that fetches 33 pages
one after another should not fail because one request failed halfway through.

**Takeaway:** the status code decides what happens next. Retry what is temporary (429, 5xx, timeouts) and wait
between attempts. Never retry what is final (403, 404). Always set a timeout, so one hanging server cannot block
your whole run.
