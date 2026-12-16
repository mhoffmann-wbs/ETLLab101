<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

The Wikipedia page of the National Football League (NFL) has a table of its 32 teams. The league is split into two
conferences, AFC and NFC, with four divisions each, and on screen the table looks like a neat rectangle: every team
sits in a row next to its conference and division. The HTML behind it is not a rectangle. “AFC” is written **once**,
with `rowspan="16"`, and the browser stretches that one cell down over 16 rows. “East” is written once with
`rowspan="4"`. So the second row of the HTML, the Miami Dolphins, contains only two cells: the team and its head
coach.

If your code reads each row's cells from left to right, the Dolphins' first cell becomes the “conference”. To get
what you see on screen, you have to rebuild the **grid** the browser draws. Go through the cells in order, put each
one into the next free slot of its row, and copy it into every slot its span covers.

<Lesson />

The slots outlined in red are the reason the algorithm works. When a new row starts, its first slots may already be
taken by a cell from above. The code skips them and only then places the row's first cell.

<TryThis>

- Step to the Miami Dolphins (row 2). Why do they land in column 2 even though they are the first cell of their
  row? Which cells filled columns 0 and 1?
- Set **Spans** to _ignored_ and place all cells. What is the conference of the Miami Dolphins now? How many of the
  8 rows are still right?
- Set the **rowspan of “East”** to 2, with spans respected. Where do the New England Patriots end up, and which
  column of row 3 stays empty? A wrong span in the source breaks the rows below it, not the row it is in.
- Open the Python code and run it with spans respected and ignored. It reads the real page, all 16 AFC rows
  included. Are the same rows right and wrong as in the grid above?

</TryThis>

Code that reads this table has to do exactly this: count the columns from the header row, keep a grid of `None`
slots, and fill it cell by cell. Only then can it read the conference, division and team from columns 0, 1 and 2.
pandas' `read_html` uses the same idea, so it can save you the loop. Knowing the algorithm still helps when a table is
irregular and you need to see why a value landed in the wrong column. (Finding the table in the page comes first: <ModuleLink to="extract-web/html-selectors" />.)

**Takeaway:** an HTML table with `rowspan` or `colspan` is not a list of rows. Rebuild the grid first: put each cell
into the next free slot of its row and copy it into every slot it covers. Then the columns mean what the headers say.
