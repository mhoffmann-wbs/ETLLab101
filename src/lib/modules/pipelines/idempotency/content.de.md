<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Eine Pipeline läuft nicht nur einmal. Sie läuft jeden Tag, sie läuft nach einem Absturz noch einmal, und manchmal
startet sie jemand versehentlich zweimal. Stelle deshalb jeder Pipeline eine Frage: Was passiert, wenn sie mit
derselben Eingabe noch einmal läuft?

Eine Pipeline ist **idempotent**, wenn die Antwort „nichts“ lautet. Nach dem zweiten Lauf sieht das Ziel genauso aus
wie nach dem ersten. Ob deine es ist, hängt vor allem davon ab, wie der letzte Schritt, das Load, seine Zeilen
schreibt.

Die Pipeline unten sammelt Fakten über die 32 Teams der National Football League (NFL) von Wikipedia: die NFL-Seite,
die die Teams auflistet, und eine Seite je Team. Sie schreibt sie in vier Tabellen: `teams` (eine Zeile je Team, jede
mit einer `team_id`, die die Datenbank vergibt), `conferences` und `championships` (je eine Zeile je Team) und
`personnel` (Owner, Head Coach und General Manager, mit dem Datum, an dem sie gelesen wurden). Ihre Schritte erklärt <ModuleLink to="pipelines/what-is-etl" />.
Hier liest sie gespeicherte Kopien der Seiten vom 2026-12-01, immer wieder,
in dieselbe Datenbank. Du wählst, wie sie lädt:

- **append**: ein einfaches `INSERT` für jede Zeile, bei jedem Lauf.
- **replace**: alle Zeilen löschen, dann wieder einfügen.
- **upsert**: ein Team einfügen oder aktualisieren, wenn es schon ein Team mit diesem Namen gibt. `personnel` ist eine
  Chronik, wer das Team wann geleitet hat, und wird deshalb nicht an Ort und Stelle aktualisiert. Es bekommt eine neue
  Zeile, entweder bei jedem Lauf oder nur, wenn sich etwas geändert hat.

Klicke ein paar Mal auf **Pipeline ausführen** und lies die Tabelle. Eine Zelle, die sich gegenüber dem Lauf davor
verändert hat, ist umrandet und zeigt, was sich verändert hat.

<Lesson />

Das Urteil schaut nur darauf, was in den Tabellen steht. Die letzte Strategie besteht: dieselben 32 Teams mit
denselben IDs, Lauf für Lauf.

<TryThis>

- Wähle **append** und führe sie zweimal aus. Was passiert in Lauf 2? Sind danach Daten in den Tabellen falsch?
- Wähle **replace** und führe sie dreimal aus. Die Anzahlen sehen gut aus. Was hat sich sonst verändert, und wer
  würde es bemerken?
- Wähle **upsert (personnel angehängt)** und führe sie dreimal aus. Kein Lauf schlägt fehl. Warum ist das die
  gefährlichste der vier Strategien?
- Welche Strategie kannst du beliebig oft ausführen? Prüfe es auch mit dem Python-Beispiel.

</TryThis>

Zu Load-Strategien gehört mehr, als hier Platz hat: welche Spalte eine Zeile identifiziert, wie du die Chronik
behältst und was zu tun ist, wenn ein Lauf mittendrin stoppt. <ModuleLink to="load" /> kommt darauf zurück.

**Das Wichtigste:** Eine Pipeline, die du gefahrlos noch einmal ausführen kannst, kannst du wiederholen, planen und
neu starten, ohne dich zu fürchten. Lass jeden Schreibvorgang sagen „stelle diesen Zustand her“ statt „füge das
hinzu“, und führe die Pipeline dann zweimal aus, um es zu beweisen.
