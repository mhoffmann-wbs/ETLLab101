<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Die Transformation hat die Daten in vier Tabellen aufgeteilt: `teams` und drei Tabellen, die mit einer `team_id`
darauf zeigen (siehe <ModuleLink to="shaping/normalise" />). Ein Fremdschlüssel sagt, dass so eine Zeile nur
existieren darf, wenn ihr Team existiert. Deshalb zählt die Reihenfolge: beim Füllen zuerst die Eltern, beim
Leeren zuerst die Kinder.

Eine Kindzeile braucht außerdem die richtige `team_id`. Der Stil `ids` schreibt die Zahlen, die die Transformation
erwartet (1 und 2), wie `DataFrame.to_sql`. Der Stil `lookup` fragt `teams` per `INSERT … SELECT` nach der ID zum
Namen, so macht es die Pipeline dieser App. Ordne die vier Tabellen an, wähle einen Stil und drücke die Knöpfe.

<Lesson />

Kinder zuerst mit `ids`: Die drei Insert-Befehle der Kindtabellen scheitern mit einem Fremdschlüsselfehler, nur
`teams` bekommt seine 2 Zeilen. Mit `lookup` gibt es gar keinen Fehler, aber die Kind-Inserts finden kein Team und
fügen 0 Zeilen ein. Das ist der schlimmere Fall, denn nichts sagt dir, dass Daten fehlen. Befehle, die gut liefen,
werden von einem späteren nicht zurückgenommen. Prüfe nach dem Laden deshalb die Zeilenzahlen und nicht nur, ob
ein Fehler fehlt.

Das Leeren läuft andersherum: Solange Kindzeilen existieren, scheitert ein Löschen aus `teams`. Nach dem Leeren und
erneutem Laden nummeriert die Datenbank die Teams 3 und 4, weil IDs nicht wiederverwendet werden. Jetzt zeigt `ids`
auf Teams, die es nicht mehr gibt, während `lookup` die richtigen weiter findet. Zweimal zu laden ist ein anderes
Problem, siehe <ModuleLink to="pipelines/idempotency" /> und <ModuleLink to="load/upsert" />. Um die Schlüssel
selbst geht es in <ModuleLink to="shaping/keys" />.

<TryThis>

- Lade _Eltern zuerst_ mit `ids`, dann mit `lookup`. Unterscheidet sich das Ergebnis?
- Schiebe `teams` ans Ende und lade mit `ids`. Welche Inserts scheitern, und wie viele Zeilen hat `teams` danach?
  Beginne neu und wiederhole es mit `lookup`. Was hat sich geändert, und was hast du nicht bekommen?
- Lade in der sicheren Reihenfolge und leere dann mit _teams zuerst_. Welcher Befehl scheitert? Leere stattdessen
  die Kinder zuerst.
- Lade nach dem Leeren noch einmal mit `ids` und sieh dir die team_ids in `teams` an. Warum scheitern jetzt alle
  Kind-Inserts? Beginne neu und wiederhole den Zyklus mit `lookup`.
- Lade zweimal in der sicheren Reihenfolge. Welche Tabellen lehnen das zweite Laden ab, welche nehmen die Zeilen
  noch einmal?
- Führe das SQL-Panel mit einer falschen Reihenfolge aus. Es stoppt beim ersten fehlgeschlagenen Befehl, die
  späteren laufen nicht.

</TryThis>

Eltern werden vor ihren Kindern geladen und nach ihnen geleert. Deshalb schreibt die Pipeline in dieser App ihre
Tabellen in der Reihenfolge `teams`, `conferences`, `personnel`, `championships`.

**Kurz gesagt:** Mit Fremdschlüsseln lädst du die Eltern zuerst und leerst die Kinder zuerst. Lass Kindzeilen ihre
`team_id` nachschlagen, statt sie anzunehmen, und prüfe die Zeilenzahlen, denn eine falsche Reihenfolge kann Daten
ohne Fehler verlieren.
