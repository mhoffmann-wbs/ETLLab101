<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Im Browser liest sich der Owner der Miami Dolphins als `Stephen Ross[8]`, wobei `[8]` ein kleiner, hochgestellter
Fußnotenmarker ist. Bei 18 der 32 NFL-Team-Seiten stehen solche Marker in der Owner(s)-Zelle der Infobox, bei 4
davon steht statt einer Zahl eine Buchstabennotiz wie `[a]`. Sie gehören nicht zum Namen des Owners und müssen
weg, bevor der Wert in der Spalte `owner` landet.

Du schreibst den naheliegenden Regex `\[\d+\]`, den Marker so, wie du ihn siehst. Lässt du ihn über den extrahierten
Text laufen, entfernt er **nichts**. Die Extraktion aus <ModuleLink to="extract-web/text-pitfalls" /> nutzt
`get_text(' ', strip=True)`, das zwischen jedes Textstück ein Leerzeichen setzt. Der Marker besteht aus mehreren
Stücken (`[`, `8`, `]`) und kommt deshalb als `[ 8 ]` an.

<Lesson />

Jeder Schritt behebt eine Sache und zeigt die nächste. Mit Leerzeichen in den Klammern, `\[\s*\d+\s*\]`, werden 15
Zeilen sauber. Die 4 Buchstabennotizen bleiben, weil `\d` nur Ziffern trifft. `\[\s*\w+\s*\]` erwischt alle 18,
aber das Leerzeichen vor jedem Marker bleibt zurück: `'Stephen Ross '` ist nicht `'Stephen Ross'`. Ein Join über
den Owner oder ein Vergleich geht daneben, und in einer Tabelle siehst du den Unterschied nicht. Das Aufräumen
(Leerzeichen vor Kommas entfernen, dann strip) behebt die Leerzeichen am Ende, und es korrigiert außerdem zwei
Zeilen, die nie einen Marker hatten, Bills und Patriots, bei denen der extrahierte Text ein Leerzeichen vor dem Komma hat (`Kraft , Chairman`).

Es geht auch ohne Regex. Das HTML markiert jede Fußnote schon als `<sup>`-Tag. Entfernst du diese Tags vor dem
Aufruf von `get_text`, bekommst du genau dieselben 32 Werte wie mit Muster drei plus Aufräumen, und in diesen Zellen
ist jedes `<sup>` ein Marker. Der Regex ist die Lösung, wenn du nur Text hast, etwa bei einer Spalte aus einer
CSV-Datei. Die Tags sind besser, solange du noch das HTML hast.

<TryThis>

- Lass `\[\d+\]` stehen und vergleiche die Spalte owner mit dem, was du im Browser siehst. Warum findet das Muster
  nichts, obwohl die Marker da sind?
- Wechsle zu `\[\s*\d+\s*\]` und suche die 4 Zeilen, die einen Marker behalten. Was haben sie gemeinsam? Welcher
  Regex behebt das?
- Nimm `\[\s*\w+\s*\]` ohne Aufräumen. Woran siehst du das Leerzeichen am Ende? Schalte das Aufräumen ein und
  vergleiche.
- Füge im Python-Code `'Buffalo Bills'` zu `TEAMS` hinzu und führe ihn mit und ohne Aufräumen aus. Zähle dann die
  Reste mit `df['owner_clean'].str.contains(r'\[', regex=True).sum()`.
- Ersetze den Regex-Schritt: Rufe in `owner_cell` vor `get_text` die Schleife
  `for sup in td.find_all('sup'): sup.decompose()` auf (schreibe vorher `td = th.find_next_sibling('td')` in eine
  eigene Zeile). Bekommst du dieselben Werte wie mit Muster drei plus Aufräumen?

</TryThis>

Solches Bereinigen musst du prüfen, nicht glauben. Die Zeilen zu zählen, in denen noch ein `[` steckt, ist eine
günstige Kontrolle. Das Kapitel <ModuleLink to="quality" /> baut solche Prüfungen auf. Der nächste Bereinigungsschritt
sind die Werte selbst, die noch Text sind: <ModuleLink to="cleaning/type-coercion" />.

**Das Wichtigste:** Schreibe einen Bereinigungs-Regex gegen den extrahierten Text, nicht gegen den Text, den du im
Browser siehst. Zähle danach, was übrig ist, und entferne lieber die `<sup>`-Tags im HTML, solange du es noch hast.
