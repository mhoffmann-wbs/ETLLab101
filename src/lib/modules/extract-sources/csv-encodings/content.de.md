<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

Viele Quellen kommen als CSV-Dateien: ein Export, ein Download, eine Datei, die ein Kollege aus Excel gespeichert
hat. Eine CSV-Datei sieht aus wie Text, auf der Platte sind es aber **Bytes**. Um aus den Bytes Zeichen zu machen,
musst du die **Kodierung** kennen, in der sie geschrieben wurden. In der Datei steht sie nirgends.

Nimm die Tabelle `teams` der Pipeline mit ihren 32 Zeilen. Alle Werte sind reines ASCII, bis auf einen: Das
Maskottchen der Kansas City Chiefs hat in seinen Jahreszahlen drei Halbgeviertstriche („–“, U+2013). In UTF-8 sind
das die drei Bytes `E2 80 93`. In Windows-1252 (cp1252, was ältere Windows-Programme schreiben) ist es das eine Byte
`96`. Derselbe Text, andere Bytes.

<Lesson />

Liest du eine Datei so, wie sie gespeichert wurde, passiert nichts. Liest du sie anders, sind die Bytes noch da,
bedeuten aber etwas anderes. Windows-1252 hat für fast jedes Byte ein Zeichen, auch für `E2`, `80` und `93`, deshalb scheitert
das falsche Lesen hier nicht: Du bekommst „â€““ in den Daten. UTF-8 ist streng. Das Byte `96` ist kein gültiges UTF-8, also löst Python einen
`UnicodeDecodeError` aus, während der `TextDecoder` eines Browsers stillschweigend „�“ einsetzt.

<TryThis>

- Speichere und lies als UTF-8: alles gut. Lies die Datei jetzt als Windows-1252. Welche Zeile geht kaputt, und was
  sagen die Hex-Bytes des Strichs? In welche drei Zeichen werden sie?
- Warum überleben 31 der 32 Zeilen die falsche Kodierung? Schau dir die Byte-Werte in der Hex-Zeile an: Welche sind
  ASCII?
- Speichere als Windows-1252 und lies als UTF-8. Warum bricht Python mit einem Fehler ab, während die Lektion „�“
  zeigt und weitermacht? Was von beidem übersieht man in einer Pipeline leichter?
- Niemand sagt dir die Kodierung einer Datei. Wie findest du sie heraus? Frag den, der sie erzeugt hat. Suche am
  Anfang nach einer Byte-Order-Mark. Probiere zuerst striktes UTF-8: Text in einer anderen Kodierung lässt sich fast
  nie zufällig so dekodieren. Bibliotheken wie `chardet` oder `charset-normalizer` raten anhand von Byte-Statistik,
  aber geraten ist nicht gewusst.

</TryThis>

Das Notebook kommt damit durch, weil seine Daten aus HTML stammen, wo der Parser die Kodierung erledigt. Bei
CSV-Dateien aus anderen Teams musst du sie selbst angeben, mit `pd.read_csv(path, encoding=…)`. Behebe es nie, indem
du die kaputten Zeichen hinterher ersetzt: Lies die Datei gleich mit der richtigen Kodierung. Quoting, Trennzeichen und
Byte-Order-Marks sind weitere Fallen. Wie du Text bereinigst, der schon in den Daten steckt, folgt in Kapitel 3
(Transform: cleaning).

**Das Wichtigste:** Eine CSV-Datei besteht aus Bytes. Kenne die Kodierung, in der sie gespeichert wurde, lies sie
genau damit und bevorzuge striktes UTF-8, damit eine falsche Annahme laut stoppt, statt leise Mojibake in deine
Tabellen zu schreiben.
