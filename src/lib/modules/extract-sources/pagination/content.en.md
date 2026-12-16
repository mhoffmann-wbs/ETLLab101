<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Say you want the list of all NFL team articles on Wikipedia. The Wikipedia API can list the members of a category,
and `Category:NFL teams` holds them. But an API does not hand you a long list in one answer. It sends one **page** and
a **token** for the next one. For `list=categorymembers`, the page holds at most `cmlimit` members and the answer
carries a `continue` block with a `cmcontinue` value. You send those values back with your next request. When an
answer comes without `continue`, you have the last page. That is the stop condition of your loop.

Two bugs are common. If you don't loop, you get the first page and take it for everything. If you don't filter,
you count too much: `Category:NFL teams` holds the 32 team articles **and** 37 subcategories (namespace 14,
titles like “Category:…”), so “69 teams” is wrong.

<Lesson />

Each row of the log is one request. The first one sends no token. Every later one sends the value from the answer
before it. The real API can filter on the server too (`cmnamespace=0`). The saved answers here don't have it, so you
filter by `ns` in your code, which works against any API.

<TryThis>

- Turn **Follow continue** off and run it. How many members do you get, and how would you notice that the list is
  incomplete? Compare it with the 32 teams you expect.
- Follow it, keeping all members. How many requests does it take, and why are there 69 members and not 32?
- Switch the **page size** to 500. What changes in the log? Why should your code still loop?
- Look at a `cmcontinue` value in the log. Why is it a token and not a page number? What happens if you send
  the same one every time?

</TryThis>

You could also read the 32 teams from the table on the NFL page (<ModuleLink to="extract-web/table-grid" />), but a
category is the usual way to list “all pages of a kind” through the API. Looping on a page number, or forgetting to
send `continue` back, gives you the same page forever, so a real crawl also needs a maximum number of requests.

**Takeaway:** loop until the answer has no `continue`, send its values back as they are, and filter what you
collect. One page is not the list, and a category is not only its articles.
