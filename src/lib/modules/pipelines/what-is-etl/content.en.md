<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

ETL stands for **extract, transform, load**. It is a job you run again and again: the data changes, so you fetch it
again. Each step does one thing.

- **Extract** gets the data out of a source as it is. Here the sources are two Wikipedia pages.
- **Transform** shapes and cleans it into the form the target expects: records become rows of the four tables
  `teams`, `conferences`, `personnel` and `championships`.
- **Load** writes the rows into the target, with SQL `INSERT` statements.

Each step is a function with a clear input and a clear output, so the whole job is `load(transform(extract(day)))`.
That is what makes ETL manageable. You can test every step on its own, and when something goes wrong you can see
which step broke.

Below, one team makes the trip: the New England Patriots on 2026-12-01. Step through it and compare what goes in
with what comes out.

<Lesson />

The three steps do not know each other. `transform` never sees a web page, and `load` never sees a record. Each
one only knows the shape of its input and its output. If you change where the data comes from, only `extract`
changes. If you change the database, only `load` changes. Try it with the dialect switch in the header.

<TryThis>

- Step to Extract. The infobox says “November 16, 1959 ; 67 years ago …”, and the record says `1959`. Which step
  turned one into the other?
- Switch the dialect in the header while you are on Load. What changes in the SQL, and what stays the same?
- If the head coach in the database were wrong, which step would you blame first? Where would you look to find out?
- In the Python code, call `extract` alone and print its output. Why does that help when something breaks?

</TryThis>

The notebook behind this app has the same three steps, only for all 32 teams. Chapters 1 and 2 cover extract,
chapters 3 and 4 transform, and chapter 5 load. Chapters 6 and 7 are about what keeps the whole job healthy when it
runs every day.

**Takeaway:** ETL is `extract`, `transform` and `load` run again and again, each as a function with a clear input
and output. That lets you test each step alone and tell which one broke.
