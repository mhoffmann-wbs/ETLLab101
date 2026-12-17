<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Der Lauf vom 2026-12-01 liefert 128 Zeilen: je 32 für `teams`, `conferences`, `personnel` und `championships`. Der
einfachste Load schickt ein `INSERT` pro Zeile, also 128 Statements. Jedes Statement ist ein **Round Trip**: Die
Pipeline schickt es, wartet, bis die Datenbank antwortet, und schickt dann das nächste. Auf derselben Maschine ist
diese Wartezeit winzig. Über ein Netzwerk ist sie oft der größte Teil des ganzen Loads.

Ein **Bulk**-Load packt viele Zeilen in ein Statement, `INSERT … VALUES (…), (…), (…)`. Mit 32 Zeilen je Statement
brauchen dieselben 128 Zeilen 4 Round Trips statt 128. Bei 30 ms pro Round Trip, einem üblichen Wert zwischen zwei
Cloud-Regionen, sind das 3,84 s gegen 0,12 s, bevor die Datenbank überhaupt etwas Echtes getan hat.

Unten sind die Tabellen leer, und der Lauf vom 2026-12-01 ist bereit zum Laden. Du wählst, wie viele Zeilen in ein
`INSERT` kommen und wie weit die Datenbank entfernt ist. Die Tabelle der Round Trips ändert sich sofort; **Laden**
schreibt die Zeilen mit der SQL-Engine in deinem Browser. Die Kindtabellen finden ihre `team_id` mit einem
`INSERT … SELECT` über eine Liste von Zeilen, die als `VALUES` geschrieben ist und über den Namen mit `teams`
verbunden wird.

<Lesson />

Das hat einen Preis. Ein Statement gilt ganz oder gar nicht, auch ohne Transaktion: Verletzt eine seiner Zeilen
einen Constraint, wird keine seiner Zeilen geschrieben. Hier hat `championships` einen `CHECK`, der 0 bis 100
League Championships erlaubt. Lies den Text zusammengeklebt (siehe <ModuleLink to="extract-web/text-pitfalls" />),
und 10 Teams bekommen Zahlen wie 62001. Zeile für Zeile lehnt die Datenbank diese 10 Zeilen ab, und die anderen 22
kommen hinein. Mit 4 Zeilen je Statement kommen nur 8 hinein, mit 8 oder mehr keine einzige, weil jeder Block
mindestens eine schlechte Zeile enthält.

pandas trifft in `to_sql` dieselbe Wahl. Standardmäßig gibt es alle Zeilen an `executemany`: ein vorbereitetes
`INSERT`, das einmal pro Zeile läuft. `method='multi'` schreibt eine `VALUES`-Liste mit `chunksize` Zeilen je
Statement. So oder so führt `to_sql` alles in einer Transaktion aus, eine abgelehnte Zeile lässt die Tabelle also
leer.

<TryThis>

- Stell den Round Trip auf 30 ms. Wie viel Zeit kosten 1 und 32 Zeilen je `INSERT`? Wechsle zur gleichen Maschine:
  Lohnt es sich dann noch, über den Unterschied nachzudenken?
- Lade mit 1 und mit 32 Zeilen je `INSERT` und vergleiche die gemessene Zeit. Sieh dir dann jeweils das SQL des
  ersten Statements an.
- Schalte den zusammengeklebten Text ein und lade mit 1, 4, 8 und 32 Zeilen je `INSERT`. Wie viele Zeilen kommen
  jeweils in `championships` an, und welche Teams sind mit dem ersten abgelehnten Statement untergegangen?
- Führe im SQL-Panel die drei Statements aus. Welche Zeilen in `championships` gibt es danach? Nimm die Zeile der
  Dolphins aus der `VALUES`-Liste und führe es erneut aus.
- Ändere im Python-Panel `chunksize` und zähle die `INSERT`s. Setze dann `62001` in eine Zeile: Wie viele Zeilen
  lässt jeder Load übrig?

</TryThis>

Wie du schlechte Zeilen von der Datenbank fernhältst, bevor sie dich einen ganzen Block kosten, zeigt dir das
Modul <ModuleLink to="quality/quarantine" />. Warum ein Load, der mittendrin stoppen kann, in einer Transaktion
laufen sollte, zeigt dir <ModuleLink to="load/transactions" />.

**Takeaway:** Jedes Statement kostet einen Round Trip, schick die Zeilen also in Blöcken, wenn die Datenbank weit
weg ist. Ein Block scheitert als Ganzes, prüfe die Zeilen also vor dem Laden, oder lade den gescheiterten Block
noch einmal Zeile für Zeile.
