<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Say you collect facts about the 32 teams of the National Football League (NFL) from Wikipedia. You need 33 pages:
the NFL page, whose table lists the teams, and one page for each team. Your code reads three kinds of facts from each
team page, each with its own function: the basics (city, stadium, colors), the personnel (owner, head coach) and the
championships. And each of the three functions fetches the team page **itself**. Without a cache that is
1 + 32 × 3 = 97 requests for 33 different pages. A cache is a dict from URL to page: ask for a URL you already have
and you get it back without a request.

A **polite delay** is a pause before every request, so the load on the site is spread out over time. It is not free:
the run takes longer. That is why it pays to send 33 requests instead of 97. The times below are simulated: every page
has a fixed latency between 150 and 399 ms, so the numbers are the same on every run.

<Lesson />

The tiles show how often each page is used. A solid dot is a request that went out, a hollow dot is a use answered from
the cache. Without the cache, every team tile has three solid dots.

Speed is not the only reason to be polite. Wikipedia's robot policy and its User-Agent policy ask bots to identify
themselves with a descriptive User-Agent that includes contact information, to send requests one after another
instead of in parallel, and not to hammer the site. `robots.txt` tells crawlers which paths they may fetch. The text of
the pages is licensed CC BY-SA: credit the source and share your data under the same license.

<TryThis>

- Switch the cache **off**. How many requests does each team page get, and how many does the NFL page get?
- Set the delay to **1 s**, with and without the cache. How long does each run take? Then compare the polite run that
  uses the cache with the run without delay and without cache. Which one is faster, and which one sends fewer
  requests?
- Set the delay to **100 ms** with the cache on and compare it with no delay and no cache. What does a short pause
  cost you when you also drop 64 requests?
- Your code sends 10 requests at the same time instead of one after another. Would the site see fewer requests? Think
  about what it would see in each second, and which rule from above you would break.

</TryThis>

Give your code one function that fetches pages, and let every other function use it. Then it is the one place where
the User-Agent, the cache and the pause belong, and the timeouts and retries from <ModuleLink to="extract-web/http-requests" /> too. Run the Python code with and without the cache: it crawls the NFL
page and only the first 4 teams to stay fast, so it sends 13 requests without the cache and 5 with it. The full crawl
sends 97 and 33.

**Takeaway:** fetch every page once and keep it in a cache, pause between requests, send them one after another and
identify yourself. You get the same data with a third of the requests, and the site can serve everybody else too.
