<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Ganze Ladevorgänge können anhängen, ersetzen oder einen Upsert machen, wie in <ModuleLink to="pipelines/idempotency" />.
Hier siehst du dir die einzelne Anweisung an. Die Tabelle `teams` enthält die Patriots schon so, wie der Lauf vom
2024-09-01 sie hinterlassen hat: `team_id` 3, noch kein Stadion (`NULL`), das Maskottchen 'Pat Patriot'. Der Lauf vom
2026-12-01 bringt ein Stadion und eine neue Website. Das Maskottchen erwähnt er nicht. Die Spalte `team_name` ist
`UNIQUE`, also weiß die Datenbank, dass die Zeile schon da ist. Was sie dann tut, hängt davon ab, wie du die
Anweisung schreibst.

Wähle eine der vier und sieh dir die Zeile davor und danach an. Die Checkbox legt fest, ob Zeilen in `conferences`
auf die Teams zeigen. Die Pipeline in dieser App lädt `teams` mit der dritten Art von Anweisung, für alle Spalten.

<Lesson />

Ein einfaches `INSERT` scheitert am eindeutigen Schlüssel: Es wird nichts geschrieben. _Ignore_ scheitert nicht,
repariert aber auch nichts: Das veraltete `NULL` beim Stadion bleibt, und du merkst es erst, wenn jemand danach
fragt. _Update_ ist der Upsert: Die neue Zeile wird eingefügt, oder, wenn der Schlüssel existiert, werden die
genannten Spalten aktualisiert. Die Zeile behält `team_id` 3 und das Maskottchen, weil die Anweisung es nicht
nennt. Das ist die Variante, die IDs stabil hält, und das brauchen die Tabellen, die auf das Team zeigen (siehe <ModuleLink
to="shaping/keys" />).

_Replace_ sieht aus wie ein Upsert, ist aber ein Löschen mit anschließendem Einfügen. Zeigen Zeilen in `conferences`
auf Team 3, stoppt der Fremdschlüssel das Löschen. Ohne sie klappt es, aber das Team bekommt eine neue `team_id` 4,
und das Maskottchen ist `NULL`, weil die Anweisung es nicht nennt. Eine ersetzte Zeile vergisst alles, was du nicht
wieder mitschreibst.

Jede Datenbank schreibt es anders: PostgreSQL und SQLite nutzen `ON CONFLICT`, MySQL nutzt `ON DUPLICATE KEY UPDATE`
und kennt `INSERT IGNORE` und `REPLACE INTO`. SQLite hat `INSERT OR REPLACE`. PostgreSQL hat kein `REPLACE`, darum
löscht die Lektion und fügt dann ein. MySQL läuft nicht im Browser: Ist MySQL gewählt, siehst du seinen Text, und das
PostgreSQL-Äquivalent läuft. Im Python-Code kann `to_sql` nur eine ganze Tabelle anhängen oder ersetzen, deshalb
schreibt es die neuen Zeilen in eine Staging-Tabelle und lässt eine SQL-Anweisung sie zusammenführen. Welche Tabelle zuerst
geladen wird, wenn Zeilen auf andere zeigen, behandelt <ModuleLink to="load/load-order" />.

<TryThis>

- Führe _insert_ aus. Welche Einschränkung nennt der Fehler, und wie sieht die Zeile danach aus?
- Führe _ignore_ aus. Kein Fehler, steht also das Stadion drin? Führe dann _update_ aus und vergleiche `team_id`,
  `stadium` und `mascot` mit vorher.
- Wähle _replace_ mit und ohne Häkchen. Was stoppt es, und was ändert sich in der Zeile, wenn es klappt? Welche
  Spalte ist verloren, und warum?
- Wechsle den Dialekt in der Kopfzeile und vergleiche die vier Anweisungen. Welche Dialekte nennen die Spalte, die
  entscheidet, ob eine Zeile schon existiert, und welche überlassen das der Tabelle?

</TryThis>

Ist die Zeile schon da, entscheidest du zwischen Scheitern, Überspringen, Aktualisieren und Ersetzen. Upsert
aktualisiert die Spalten, die du nennst, behält die ID und lässt die übrigen in Ruhe.

**Das Wichtigste:** Schreibe das Laden als Upsert auf einen eindeutigen Schlüssel. Es kann ohne Schaden noch einmal
laufen, behält die IDs, auf die andere Tabellen zeigen, und löscht keine Spalten, die es nicht nennt.
