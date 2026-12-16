<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Ein Load ist nicht ein Schreibvorgang, sondern viele. Der Load der NFL-Pipeline schickt 124 Statements nacheinander an
die Datenbank: erst alle für `teams`, dann `conferences`, `personnel` und `championships`. Dazwischen kann die
Verbindung an jeder Stelle abbrechen. Wie sehen die Tabellen dann aus?

Standardmäßig wird jedes Statement für sich festgeschrieben. Was vor dem Abbruch lief, bleibt, was danach käme,
passiert nie. Eine **Transaktion** ändert das: Du startest sie mit `BEGIN`, und erst `COMMIT` lässt alle ihre
Statements auf einmal gelten. Bricht die Verbindung vor dem `COMMIT` ab, wirft die Datenbank sie alle weg.

Unten enthalten die Tabellen den Lauf der Pipeline vom 2024-09-01. Der Load vom 2026-12-01 soll sie aktualisieren. Du
bestimmst, nach welchem Statement die Verbindung abbricht und ob der Load in einer Transaktion läuft. Die Patriots
haben sich an diesem Tag an drei Stellen geändert: ein neues Stadion in `teams`, ein neuer Head Coach in
`personnel`, eine Conference-Meisterschaft mehr in `championships`.

<Lesson />

Ohne Transaktion sind die Tabellen halb 2024, halb 2026: ein Zustand, den es an keinem Tag gab. Mit Transaktion ist
vom gescheiterten Load nichts zu sehen. Eine Wiederholung, die durchläuft, landet in beiden Fällen am selben Ziel,
weil der Load ein Upsert ist und `personnel` nur geänderte Zeilen bekommt (siehe <ModuleLink to="pipelines/idempotency" />). Dazwischen aber haben Leser einer Tabelle ohne
Transaktion den gemischten Zustand gesehen.

<TryThis>

- Lass die Verbindung ohne Transaktion nach 34 Statements abbrechen. Welche der drei Patriots-Werte stammen von 2026,
  welche von 2024? Verschiebe den Abbruch auf 98 und vergleiche.
- Schalte die Transaktion ein und führe bei 34 noch einmal aus, dann bei 98 und bei 0. Wie sehen die Tabellen jedes
  Mal aus, und wie sehen die Zellen der Statements aus, die gelaufen sind?
- Klicke in beiden Modi auf **Wiederholen**. Enden sie im selben Zustand? Was hat ein Leser dazwischen gesehen?
- Führe im SQL-Panel die drei Statements aus und lies den Fehler. Tippe dann `COMMIT;` als einziges Statement, führe
  es aus und prüfe mit `SELECT stadium FROM teams;`. Mach das in PostgreSQL und in SQLite: Was passiert mit dem
  `UPDATE`, das vor dem Fehler lief?

</TryThis>

Wie ein Load seine Zeilen schreibt (aktualisieren oder einfügen und überspringen), behandelt <ModuleLink to="load/upsert" />, und in welcher Reihenfolge seine Tabellen drankommen, <ModuleLink to="load/load-order" />. Der Explorer hat denselben Transaktionsschalter an seinem Load-Knoten, du kannst es also an einer ganzen Pipeline ausprobieren.

**Das Wichtigste:** Ein Load, der mittendrin stoppen kann, muss ganz oder gar nicht passieren. Fasse seine Statements
in einer Transaktion zusammen, dann lässt ein Abbruch die Tabellen unverändert und eine Wiederholung beginnt sauber,
und wisse, dass sich ein Fehler in einer Transaktion in PostgreSQL und SQLite verschieden verhält.
