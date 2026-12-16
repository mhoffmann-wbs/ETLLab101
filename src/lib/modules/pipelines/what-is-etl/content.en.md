<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

ETL stands for **extract, transform, load**. It is the job of getting data from where it is to where you need it,
in the shape you need it. And it is a job you run again and again: the source changes, so you fetch it again.

The example on this site is American football. Wikipedia has a page about the National Football League (NFL) with a
table of its 32 teams, and every team has its own page with an **infobox**, the box of facts on the right: the city,
the stadium, the head coach and so on. Say you want those facts in a small database, where you can query them with
SQL. Each of the three steps does one part of that job:

- **Extract** gets the data out of the source as it is. Here it reads the NFL page and the team's page and picks
  out the values.
- **Transform** shapes and cleans the values into the form the target expects. The target has four tables: `teams`
  (name, city, stadium, colors …), `conferences` (which half of the league, AFC or NFC, and which division the team
  plays in), `personnel` (owner, head coach, general manager) and `championships` (how many titles).
- **Load** writes the rows into the target, with SQL `INSERT` statements.

Each step is a function with a clear input and a clear output, so the whole job is `load(transform(extract(day)))`.
The `day` is there because Wikipedia changes: the same job gives a different result on another day. This site reads
saved copies of the pages (snapshots), so you get the same result every time you try.

Below, one team makes the trip: the New England Patriots, as their pages looked on 2026-12-01. Step through it and
compare what goes in with what comes out.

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

The full job does the same for all 32 teams: one NFL page and 32 team pages. The other pages of this chapter ask
what happens around the three steps: where the transform runs, when the rows arrive, and what happens when the job
runs twice.

**Takeaway:** ETL is `extract`, `transform` and `load` run again and again, each as a function with a clear input
and output. That lets you test each step alone and tell which one broke.
