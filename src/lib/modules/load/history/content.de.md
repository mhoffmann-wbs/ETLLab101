<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Eine Tabelle, die nur den aktuellen Stand enthält, beantwortet „Wer ist Head Coach?“ und vergisst alles davor. Behältst
du stattdessen jede Änderung, beantwortet sie auch „Wer war letztes Jahr Head Coach?“. Der Trick ist alt und einfach:
Lade eine Zeile nur, wenn sich etwas geändert hat, und gib jeder Zeile einen Gültigkeitszeitraum, `valid_from` und
`valid_to`. Jede Zeile ist dann eine _Version_ des Teams. Das nennt man eine Slowly Changing Dimension vom Typ 2.

Die Pipeline hier lädt `personnel` so: eine neue Zeile nur, wenn sich Owner, President, Head Coach oder General
Manager geändert haben. Über 5 Läufe ergibt das 121 Änderungszeilen für 32 Teams, und im ersten Lauf hat jedes Team
eine (32). Das sind dieselben Zeilen, die <ModuleLink to="shaping/dedupe" /> dedupliziert hat. Eine Version gilt ab
ihrem `extraction_date`, bis die nächste Version desselben Teams eintrifft. `valid_to` ist exklusiv, und `NULL`
bedeutet aktuell. Wähle ein Team und einen Tag. Die Chiefs haben 1 Version, die Patriots 3, die Raiders 5.

<Lesson />

Die Frage „Wer war es am Tag X?“ ist die As-of-Abfrage: `valid_from <= day AND (valid_to IS NULL OR day < valid_to)`.
Genau eine Version passt, oder keine. Bei den Patriots steht in der Tabelle Bill Belichick von 2019-09-01 bis
2024-09-01, Jerod Mayo bis 2026-12-01 und danach Mike Vrabel (aktuell). Am 2019-01-01 gibt es gar keine Version.

Hier ist `valid_to` nicht gespeichert. Die Fensterfunktion `LEAD` leitet es aus der nächsten Zeile desselben Teams ab,
und sie funktioniert auf PostgreSQL und SQLite gleich. Der andere gängige Weg ist, es zu speichern: Kommt eine
Änderung, setzt du per `UPDATE` das `valid_to` der alten Zeile und fügst die neue per `INSERT` ein. Das macht Lesen
einfacher und Schreiben aufwendiger, und beide Anweisungen gehören in eine Transaktion.

Ein Vorbehalt entscheidet, wie weit du den Daten trauen kannst. Es sind die Tage, an denen die Pipeline die Seite
_gesehen_ hat, nicht die Tage, an denen etwas passiert ist. Die Pipeline lief am 2019-09-01, 2020-09-15, 2022-09-01,
2024-09-01 und 2026-12-01, und dazwischen weiß sie nichts. Am 2025-06-01 steht bei den Patriots Jerod Mayo, weil sie
das im Lauf davor gesehen hat. Eine Änderung trägt das Datum des Laufs, der sie gefunden hat, und eine Änderung, die
zwischen zwei Läufen kommt und wieder geht, wird nie gesehen. Öfter laufen verkleinert die Lücke, schließt sie aber
nie. Nur bei Änderung zu laden macht das Laden außerdem wiederholbar: siehe <ModuleLink to="pipelines/idempotency" />
und <ModuleLink to="load/upsert" />.

<TryThis>

- Wähle die Patriots und setze den Tag auf 2025-06-01. Welche Version gilt, und welche `valid_from` und `valid_to`
  hat sie? Gehe dann zu 2024-09-01 und zu 2024-08-31. Warum gehört der Grenztag zur neuen Version?
- Setze den Tag auf 2019-01-01. Was liefert das SQL, und was sagt die Tabelle?
- Vergleiche die Chiefs und die Raiders. Wie viele Versionen hat jedes Team, und was sagt das darüber, wie oft sich
  ihre Personen ändern?
- Ändere im SQL `LEAD(extraction_date)` zu `LAG(extraction_date)`. Was steht dann in `valid_to`, und findet der
  As-of-Filter noch die richtige Zeile?

</TryThis>

Historie behalten heißt, pro Änderung eine Zeile mit Gültigkeitszeitraum zu laden, damit du fragen kannst, was an
einem beliebigen Tag galt. Die Daten sagen nur, wann die Pipeline hingeschaut hat.

**Das Wichtigste:** Lade eine Zeile nur bei einer Änderung und gib ihr `valid_from` und `valid_to`. Eine
As-of-Abfrage wählt die Version mit `valid_from <= day < valid_to`, und die Daten sind die Tage, an denen du die
Änderung gesehen hast, nicht die, an denen sie passiert ist.
