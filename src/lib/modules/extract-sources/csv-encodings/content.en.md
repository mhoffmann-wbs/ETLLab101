<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Many sources arrive as CSV files: an export, a download, a file a colleague saved from Excel. A CSV file looks like
text, but on disk it is **bytes**. To turn the bytes into characters you must know the **encoding** they were written
in. Nobody writes it into the file.

Take a table of the 32 teams of the National Football League (NFL), one row per team with its name, city, stadium and
mascot, collected from Wikipedia. All values are plain ASCII except one: the Kansas City Chiefs' mascot
has three en dashes (“–”, U+2013) in its years. In UTF-8 the dash is the three bytes `E2 80 93`. In Windows-1252
(cp1252, what older Windows tools write) it is the single byte `96`. Same text, different bytes.

<Lesson />

Read a file the way it was saved and nothing happens. Read it the other way and the bytes are still there, but they
mean something else. Windows-1252 has a character for almost every byte, including `E2`, `80` and `93`, so here the
wrong read does not fail: you get “â€“” in the data. UTF-8 is strict. The byte `96` is not valid UTF-8, so Python
raises a `UnicodeDecodeError`, while a browser's `TextDecoder` quietly puts “�” in its place.

<TryThis>

- Save and read as UTF-8: all fine. Now read it as Windows-1252. Which row breaks, and what do the hex bytes of the
  dash say? Which three characters do they turn into?
- Why do 31 of the 32 rows survive the wrong encoding? Look for the byte values in the hex line: which ones are
  ASCII?
- Save as Windows-1252 and read as UTF-8. Why does Python stop with an error, while the lesson shows “�” and carries
  on? Which of the two is easier to miss in a pipeline?
- Nobody tells you a file's encoding. How would you find out? Ask whoever made it. Look for a byte order mark at the
  start. Try strict UTF-8 first: text in another encoding almost never decodes by accident. Libraries like
  `chardet` or `charset-normalizer` guess from byte statistics, but a guess is not the truth.

</TryThis>

Web pages have it easier: a page names its encoding (in the HTTP header or a `meta charset` tag), and the HTML parser
applies it. A CSV file names nothing, so you name the encoding yourself, with `pd.read_csv(path, encoding=…)`. The
fix is never to replace the broken characters afterwards: read the file with the right encoding. Quoting, delimiters
and byte order marks are further traps. Cleaning text that is already in the data is the topic of <ModuleLink to="cleaning" />.

**Takeaway:** a CSV file is bytes. Know the encoding it was saved in, read it with exactly that, and prefer UTF-8
strictly, so a wrong guess stops loudly instead of quietly writing mojibake into your tables.
