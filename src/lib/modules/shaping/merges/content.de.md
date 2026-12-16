<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Ein Merge verbindet Zeilen über einen Schlüssel. Eine Zeile, deren Schlüssel keinen Partner findet, ist für den Merge
kein Fehler, sondern einfach eine Zeile ohne Partner, und was mit ihr passiert, hängt an einem Wort: `how`. Der
Standard ist `inner`, er behält nur die Zeilen, die zusammenpassen. Ein Schlüssel, der nur ein bisschen abweicht,
verliert also Zeilen, und keine Meldung sagt es dir.

Hier wird die Teams-Tabelle der Seite (Conference, Division, Teamname) mit der geladenen Tabelle `teams` verbunden,
die die `team_id` hat. Die Seite schreibt zehn Namen mit Fußnotenzeichen, etwa `Indianapolis Colts*` und
`Chicago Bears*†` (siehe <ModuleLink to="cleaning/footnotes" />), während `teams` die sauberen Namen enthält. Woher die
Tabellenzeilen kommen, zeigt <ModuleLink to="extract-web/table-grid" />. Probiere die vier Werte von `how` mit den
Namen, wie sie sind, und schalte dann das Bereinigen ein.

<Lesson />

`indicator=True` fügt eine Spalte `_merge` hinzu, die sagt, woher jede Zeile kommt: `both`, `left_only` oder
`right_only`. Damit ist der Verlust sichtbar: Zehn Seitenzeilen sind bei einem Left-Merge `left_only`. Ohne sie musst
du zählen. Die billigste Prüfung ist die Zeilenzahl vor und nach dem Merge: `32 rows in, 22 rows out` erzählt schon
alles. Ein Left-Merge behält die Zeilen, aber die verbreitete nächste Zeile `dropna(subset=['team_id'])` wirft
dieselben zehn wieder weg.

Die richtige Lösung ist kein anderes `how`, sondern gleiche Schlüssel, hier mit derselben Bereinigung, die die
Teamnamen schon bekommen: `[…]`, `*` und `†` entfernen. Dann liefert jedes `how` dieselben 32 passenden Zeilen. In
SQL sieht es genauso aus: `JOIN` gibt 22 Zeilen zurück, `LEFT JOIN` 32 mit nur 22 ids. Auch SQL warnt nicht, du
musst also an beiden Stellen zählen. Zeilenzahlen gehören zu den Prüfungen im Kapitel <ModuleLink to="quality" />.

<TryThis>

- Lass die Namen, wie sie sind, und vergleiche `inner` mit `left`. Welche Zahl, die Zeilen raus oder die
  `left_only`-Zahl, zeigt dir, dass Teams fehlen, und welche Zahl siehst du nur, wenn du weißt, dass es 32 sein
  müssen?
- Wechsle zu `outer` und filtere auf die Zeilen ohne Partner. Warum erscheint dasselbe Team zweimal, einmal als
  `left_only` und einmal als `right_only`?
- Führe den Python-Code mit `left` aus und füge vor dem Print `merged = merged.dropna(subset=['team_id'])` ein.
  Welche Zeilenzahl kommt heraus, und zu welchem `how` passt sie?
- Füge nach dem Merge `assert len(merged) == len(conferences_df), 'rows lost in the merge'` ein. Bei welchem `how` und
  welcher Bereinigung stoppt er das Skript? Stoppt `validate='one_to_one'` ebenfalls, oder prüft es etwas anderes?

</TryThis>

Die Schlüssel entscheiden, was ein Merge behält, also prüfe sie vor dem Merge. Was identifiziert eine Zeile, und ist
es auf beiden Seiten dasselbe? Das ist das nächste Modul, <ModuleLink to="shaping/keys" />, und das danach behandelt,
was passiert, wenn ein Schlüssel doppelt vorkommt: <ModuleLink to="shaping/dedupe" />.

**Das Wichtigste:** Ein Merge, der nicht passt, lässt Zeilen ohne Fehler weg oder leer, und `inner` ist der Standard.
Mache zuerst die Schlüssel gleich, vergleiche die Zeilenzahlen vor und nach dem Merge und nutze `indicator=True`, wenn
du die Zeilen ohne Partner sehen willst.
