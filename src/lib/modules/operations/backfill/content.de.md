<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Ein geplanter Lauf gehört zu einem Tag, seinem **logischen Datum**: Der Lauf „für 2022-09-01“ liest die Quelle so, wie
sie an diesem Tag war, und schreibt `2022-09-01` in `extraction_date`, egal wann er tatsächlich läuft. Meist sind beide
Daten gleich. Schlägt ein Lauf fehl, fallen sie auseinander: Der Lauf für diesen Tag findet später statt oder nie.
Vergangene logische Daten nachträglich auszuführen heißt **Backfill**. Dasselbe passiert, wenn eine neue Pipeline die
Jahre lädt, bevor es sie gab, oder wenn eine korrigierte Pipeline die Tage wiederholt, die sie falsch geladen hat.

Unten ist der Lauf für 2022-09-01 fehlgeschlagen. Die anderen vier Tage liefen pünktlich. Es gibt vier Wege, damit
umzugehen, und jeder wird mit den fünf Läufen verglichen, die pünktlich durchliefen.

<Lesson />

**Auslassen** lässt die aktuellen Tabellen genau richtig, denn der letzte Lauf hat sie geschrieben. Aber der
Geschichte in `personnel` fehlen 18 Personensets, die nur der Lauf von 2022 gesehen hat, etwa Lovie Smith, der die
Texans eine Saison lang trainierte, und Nathaniel Hackett bei den Broncos. Nichts wird sie je wieder erfassen: Die
Seiten haben sich seitdem geändert.

**Nachholen** schließt diese Lücke und macht etwas anderes kaputt. Die Tabellen `teams` und `championships` halten eine
Zeile pro Team, den aktuellen Stand, und das Laden überschreibt ihn mit dem, was es extrahiert. Nach dem 2026-12-01
schreibt der Lauf von 2022 211 ältere Werte über neuere. Stadt, Bundesstaat, Stadion, Gründungsjahr und Website werden
für alle 32 Teams wieder `NULL`, weil der Lauf von 2022 sie nicht liest. Die Seahawks haben wieder einen Meistertitel.
Nichts ist fehlgeschlagen. Nur ein Alarm auf die Daten bemerkt es: Die Meistertitel ergeben zusammen 86 statt 111
(siehe <ModuleLink to="operations/run-log" />).

Auch die Geschichte leidet. Das Laden fügt eine Zeile in `personnel` nur ein, wenn die Personen von der neuesten Zeile
des Teams abweichen. Diese Regel setzt voraus, dass die Tage in Reihenfolge kommen. Der Backfill vergleicht 2022 mit
2026, nicht mit 2020, und fügt so 11 Zeilen ein, die die Personen der Zeile des Teams von 2020 wiederholen. Und eine
Abfrage, die die zuletzt eingefügte Zeile für die aktuelle hält, sagt jetzt, Bill Belichick trainiere die Patriots.
Nach `extraction_date` sortiert stimmt die Antwort in jedem Plan.

**Nachholen, dann den letzten Tag wiederholen** legt die neuesten Daten wieder obenauf: Die aktuellen Tabellen stimmen
wieder, mit einem Lauf mehr. Die 11 wiederholten Zeilen bleiben. **Neu aufbauen** leert die Tabellen und führt jeden Tag
der Reihe nach aus. Es endet genau dort, wo die pünktlichen Läufe endeten, und kostet neun Läufe statt fünf. Bei Jahren
täglicher Läufe ist das der Preis eines Neuaufbaus.

Die sauberere Lösung steckt im Laden: Ein Lauf überschreibt den aktuellen Stand nie mit einem älteren logischen Datum.
Das Python-Panel unten zeigt diesen Schutz. In einer Datenbank ist er eine Bedingung am Upsert, die eine Spalte mit dem
Datum braucht, aus dem die aktuelle Zeile stammt (siehe <ModuleLink to="load/upsert" />).

<TryThis>

- Führe „nachholen“ aus. Welche Spalten weichen ab, und warum taucht `conferences` nicht darunter auf?
- Vergleiche „nachholen“ und „nachholen, dann den letzten Tag wiederholen“. Was hat der zusätzliche Lauf behoben, und
  was nicht?
- Führe nach „nachholen“ die SQL-Abfrage aus. Welche Zeile der Patriots kommt zuletzt, und welche hat das neueste
  Datum? Ändere die Abfrage so, dass sie den aktuellen Coach liefert, egal in welcher Reihenfolge die Läufe kamen.
- Schalte im Python-Panel mit dem Plan „nachholen“ den Schutz ein. Was ist am Ende der aktuelle Stand?
- Ein Neuaufbau von fünf Tagen kostet fünf Läufe. Wie viele Läufe kostete ein Neuaufbau, wenn die Pipeline zwei Jahre
  lang täglich gelaufen wäre? Was kostete es, nur den letzten Tag zu wiederholen?

</TryThis>

**Das Wichtigste:** Jeder Lauf gehört zu einem logischen Datum, und das Datum geht mit seinen Zeilen. Ein Backfill führt ein
vergangenes Datum später aus: Geschichtstabellen nehmen es als eine weitere datierte Zeile, aber eine Tabelle, die nur
den aktuellen Stand hält, darf ein älteres Datum kein neueres überschreiben lassen. Schütze das Schreiben entweder per
Datum, oder führe nach dem Backfill den neuesten Tag erneut aus.
