<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

Jede Pipeline extrahiert, transformiert und lädt. Die Reihenfolge ist eine Wahl. Bei **ETL** transformiert dein Code
die Daten, bevor sie geladen werden: Nur die fertigen Zeilen erreichen die Datenbank. Bei **ELT** lädst du zuerst die
Rohdaten und transformierst sie in der Datenbank, mit SQL.

Der Unterschied zeigt sich, wenn etwas schiefgeht. Angenommen, deine Transformation kannte das Label „Owner(s)“ nicht,
also ist `owner` bei einigen Teams leer. Bei ETL sind die Rohdaten weg. Du korrigierst die Label-Liste und lädst alle
33 Seiten neu. Bei ELT liegen die Rohzeilen noch in einer Tabelle. Du korrigierst das SQL und führst es erneut aus,
ohne neuen Request.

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
`sqlite3`-Tabelle im Speicher und führt dann dasselbe SQL aus. Kapitel 3 (Transform: cleaning), Kapitel 4 (Transform:
shaping) und Kapitel 5 (Load) behandeln die Transform- und Load-Schritte ausführlich.

**Das Wichtigste:** ETL transformiert vor dem Laden und behält nur das Ergebnis. ELT lädt zuerst die Rohdaten und
transformiert sie in der Datenbank. Eine falsche Transformation behebst du dann durch Ändern des SQL, nicht durch
erneutes Laden der Quellen.
