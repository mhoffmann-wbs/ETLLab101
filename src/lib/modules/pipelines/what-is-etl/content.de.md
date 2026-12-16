<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

ETL steht für **Extract, Transform, Load**. Es ist eine Aufgabe, die du immer wieder ausführst: Die Daten ändern
sich, also holst du sie erneut. Jeder Schritt macht eine Sache.

- **Extract** holt die Daten so aus einer Quelle, wie sie sind. Hier sind die Quellen zwei Wikipedia-Seiten.
- **Transform** formt und bereinigt sie in die Form, die das Ziel erwartet: Aus Records werden Zeilen der vier
  Tabellen `teams`, `conferences`, `personnel` und `championships`.
- **Load** schreibt die Zeilen mit SQL-`INSERT`-Anweisungen ins Ziel.

Jeder Schritt ist eine Funktion mit klarer Eingabe und klarer Ausgabe, die ganze Aufgabe ist also
`load(transform(extract(day)))`. Das macht ETL beherrschbar. Du kannst jeden Schritt einzeln testen, und wenn etwas
schiefgeht, siehst du, welcher Schritt kaputt ist.

Unten macht ein Team die Reise: die New England Patriots am 2026-12-01. Geh die Schritte durch und vergleiche, was
hineingeht und was herauskommt.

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

Das Notebook hinter dieser App hat dieselben drei Schritte, nur für alle 32 Teams. Kapitel 1 und 2 behandeln
Extract, Kapitel 3 und 4 Transform und Kapitel 5 Load. In Kapitel 6 und 7 geht es darum, was die ganze Aufgabe
gesund hält, wenn sie jeden Tag läuft.

**Das Wichtigste:** ETL ist `extract`, `transform` und `load`, immer wieder ausgeführt, jeweils als Funktion mit
klarer Eingabe und Ausgabe. So kannst du jeden Schritt allein testen und erkennen, welcher kaputt ist.
