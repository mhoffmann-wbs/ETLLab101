<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

ETL steht für **Extract, Transform, Load**. Es ist die Aufgabe, Daten von dort, wo sie liegen, dorthin zu bringen,
wo du sie brauchst, und zwar in der Form, die du brauchst. Und es ist eine Aufgabe, die du immer wieder ausführst: Die
Quelle ändert sich, also holst du sie erneut.

Das Beispiel auf dieser Website ist American Football. Wikipedia hat eine Seite über die National Football League (NFL)
mit einer Tabelle ihrer 32 Teams, und jedes Team hat eine eigene Seite mit einer **Infobox**, dem Kasten mit Fakten
rechts: die Stadt, das Stadion, der Head Coach und so weiter. Angenommen, du willst diese Fakten in einer kleinen
Datenbank haben, in der du sie mit SQL abfragen kannst. Jeder der drei Schritte erledigt einen Teil dieser Aufgabe:

- **Extract** holt die Daten so aus der Quelle, wie sie sind. Hier liest es die NFL-Seite und die Seite des Teams und
  pickt die Werte heraus.
- **Transform** formt und bereinigt die Werte in die Form, die das Ziel erwartet. Das Ziel hat vier Tabellen: `teams`
  (Name, Stadt, Stadion, Farben …), `conferences` (welche Hälfte der Liga, AFC oder NFC, und in welcher Division das
  Team spielt), `personnel` (Owner, Head Coach, General Manager) und `championships` (wie viele Titel).
- **Load** schreibt die Zeilen mit SQL-`INSERT`-Anweisungen ins Ziel.

Jeder Schritt ist eine Funktion mit klarer Eingabe und klarer Ausgabe, die ganze Aufgabe ist also
`load(transform(extract(day)))`. Der `day` ist da, weil sich Wikipedia ändert: Dieselbe Aufgabe liefert an einem
anderen Tag ein anderes Ergebnis. Diese Website liest gespeicherte Kopien der Seiten (Snapshots), du bekommst also bei
jedem Versuch dasselbe Ergebnis.

Unten macht ein Team die Reise: die New England Patriots, so wie ihre Seiten am 2026-12-01 aussahen. Geh die Schritte
durch und vergleiche, was hineingeht und was herauskommt.

<Lesson />

Die drei Schritte kennen einander nicht. `transform` sieht nie eine Webseite, und `load` sieht nie einen Record.
Jeder kennt nur die Form seiner Eingabe und seiner Ausgabe. Wenn sich ändert, woher die Daten kommen, ändert sich
nur `extract`. Wenn du die Datenbank wechselst, ändert sich nur `load`. Probiere es mit dem Dialekt-Schalter in der
Kopfzeile.

<TryThis>

- Geh zu Extract. Die Infobox sagt „November 16, 1959 ; 67 years ago …“, und der Record sagt `1959`. Welcher
  Schritt hat das eine in das andere verwandelt?
- Wechsle den Dialekt in der Kopfzeile, während du bei Load bist. Was ändert sich im SQL, und was bleibt gleich?
- Wenn der Head Coach in der Datenbank falsch wäre, welchen Schritt würdest du zuerst verdächtigen? Wo würdest du
  nachsehen?
- Rufe im Python-Code `extract` allein auf und gib seine Ausgabe aus. Warum hilft das, wenn etwas kaputtgeht?

</TryThis>

Die ganze Aufgabe macht dasselbe für alle 32 Teams: eine NFL-Seite und 32 Teamseiten. Die anderen Seiten dieses
Kapitels fragen, was um die drei Schritte herum passiert: wo die Transformation läuft, wann die Zeilen ankommen und
was passiert, wenn die Aufgabe zweimal läuft.

**Das Wichtigste:** ETL ist `extract`, `transform` und `load`, immer wieder ausgeführt, jeweils als Funktion mit
klarer Eingabe und Ausgabe. So kannst du jeden Schritt allein testen und erkennen, welcher kaputt ist.
