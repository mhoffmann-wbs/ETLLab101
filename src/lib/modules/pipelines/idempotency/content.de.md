<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

Eine Pipeline läuft nicht nur einmal. Sie läuft jeden Tag, sie läuft nach einem Absturz noch einmal, und manchmal
startet sie jemand versehentlich zweimal. Stelle deshalb jeder Pipeline eine Frage: Was passiert, wenn sie mit
derselben Eingabe noch einmal läuft?

Eine Pipeline ist **idempotent**, wenn die Antwort „nichts“ lautet. Nach dem zweiten Lauf sieht das Ziel genauso aus
wie nach dem ersten. Ob deine es ist, hängt vor allem davon ab, wie die Load-Stufe schreibt: mit einfachen
`INSERT`s, mit Löschen und Neueinfügen oder mit einem Upsert.

Unten läuft die echte Pipeline auf dem Snapshot vom 2026-12-01, immer wieder in dieselbe leere Datenbank. Wähle eine
Strategie, klicke ein paar Mal auf **Pipeline ausführen** und lies die Tabelle. Eine Zelle, die sich gegenüber dem
Lauf davor verändert hat, ist umrandet und zeigt, was sich verändert hat.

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

Das Laden im Notebook ist die letzte Strategie: Es macht ein Upsert für die Teams und fügt nur dann eine
personnel-Zeile ein, wenn sich Coach oder Management geändert haben. Kapitel 5 (Load) geht darauf ausführlich ein:
Upserts, Schlüssel, Transaktionen und was zu tun ist, wenn ein Lauf mittendrin stoppt.

**Das Wichtigste:** Eine Pipeline, die du gefahrlos noch einmal ausführen kannst, kannst du wiederholen, planen und
neu starten, ohne dich zu fürchten. Lass jeden Schreibvorgang sagen „stelle diesen Zustand her“ statt „füge das
hinzu“, und führe die Pipeline dann zweimal aus, um es zu beweisen.
