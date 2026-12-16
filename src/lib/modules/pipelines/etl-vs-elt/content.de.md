<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Jede Pipeline extrahiert, transformiert und lädt (<ModuleLink to="pipelines/what-is-etl" /> zeigt die drei
Schritte). Die Reihenfolge ist eine Wahl. Bei **ETL** transformiert dein Code
die Daten, bevor sie geladen werden: Nur die fertigen Zeilen erreichen die Datenbank. Bei **ELT** lädst du zuerst die
Rohdaten und transformierst sie in der Datenbank, mit SQL.

Der Unterschied zeigt sich, wenn die Transformation falsch ist. Nimm die Infoboxen der NFL-Teamseiten auf Wikipedia,
den Kasten mit Fakten rechts auf jeder Seite. Jede Zeile darin hat ein Label und einen Wert, etwa „Head coach“ →
„Mike Vrabel“. Deine Transformation macht daraus Spalten, mit einer Liste von Labels je Spalte: „Owners“ füllt
`owner`, „Colors“ füllt `colors`. Aber 2024 stand auf den Seiten „Owner(s)“ und „Team colors“, also bleiben `owner`
und `colors` auf diesen Seiten leer. (Warum sich Labels ändern und wie du damit umgehst, ist das Thema von <ModuleLink to="extract-web/infobox-labels" />.)

Bei ETL sind die Rohdaten nach der Transformation weg. Du korrigierst die Label-Liste und führst die ganze Aufgabe
noch einmal aus: die NFL-Seite mit der Liste der Teams plus die 32 Teamseiten, also 33 Requests. Bei ELT liegen die
Rohzeilen noch in einer Tabelle. Du korrigierst das SQL und führst es erneut aus, ohne neuen Request.

<Lesson />

Die Abfrage dreht die Rohzeilen (eine je Label) in eine Zeile je Team, mit `MAX(CASE WHEN label IN (…) THEN value END)`
für jedes Feld. Ein Label, das nicht in der Liste steht, ergibt `NULL`, keinen Fehler.

<TryThis>

- Führe die erste Abfrage aus. Welche Teams haben keinen owner, und warum? Sieh dir die Labels in der Rohtabelle an.
- Füge `'Owner(s)'` zur owner-Liste und `'Team colors'` zur colors-Liste hinzu und führe sie erneut aus (oder wechsle
  zu _nach der Korrektur_). Wie viele Requests hat diese Korrektur gekostet?
- Was speichert die Rohtabelle, das die Zieltabellen nie brauchen? Denke an „Fight song“ und „Mascot“.
- Wann würdest du trotzdem ETL wählen? Denke an eine Quelle, die du nicht speichern darfst, oder ein Ziel, das klein
  und sauber bleiben muss.

</TryThis>

Der Preis von ELT ist real. Du behältst mehr Daten, und du brauchst eine Datenbank, die die Transformation leisten
kann. ETL hält das Ziel klein und sauber und ist die richtige Wahl, wenn die Rohdaten groß oder sensibel sind oder
nicht gespeichert werden dürfen. Der Python-Code oben ist ELT im Kleinen: Er lädt jede Infobox-Zeile in eine
`sqlite3`-Tabelle im Speicher und führt dann dasselbe SQL aus.

**Das Wichtigste:** ETL transformiert vor dem Laden und behält nur das Ergebnis. ELT lädt zuerst die Rohdaten und
transformiert sie in der Datenbank. Eine falsche Transformation behebst du dann durch Ändern des SQL, nicht durch
erneutes Laden der Quellen.
