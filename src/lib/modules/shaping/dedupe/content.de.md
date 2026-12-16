<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Lässt du eine Pipeline laufen, die jedes Mal eine Zeile pro Team anhängt, entstehen Duplikate, ob du willst oder
nicht. Läuft sie am selben Tag aus Versehen zweimal, steht jede Zeile doppelt da. Läuft sie jeden Tag, wiederholen
sich die meisten Zeilen vom Vortag. Duplikate zu entfernen klingt nach einem einzigen Aufruf, aber zuerst musst du
entscheiden, was „gleich“ heißt: in welchen Spalten zwei Zeilen übereinstimmen müssen.

Die Daten sind die Tabelle `personnel`, die so eine Pipeline hinterlässt: 32 Zeilen pro Lauf, jede mit einer
`personnel_id`, die sich die Datenbank ausgedacht hat. Probiere beide Fälle aus, fünf tägliche Läufe (2019-09-01
bis 2026-12-01, 160 Zeilen) und den letzten Tag zweimal (64 Zeilen), jeweils mit allen drei Schlüsseln. Die Tabelle
zeigt drei Teams: die Chiefs, deren Personen sich nie ändern, die Patriots, die ihren Coach wechseln, und die
Raiders, bei denen sich in jedem Lauf etwas ändert.

<Lesson />

Mit allen Spalten als Schlüssel ist nichts ein Duplikat, weil `personnel_id` in jeder Zeile anders ist. Ohne sie
verschwindet der zweite Lauf desselben Tages (64 → 32), aber fünf Tage ergeben weiter 160 Zeilen, weil sich
`extraction_date` unterscheidet. Erst der Vergleich von Team und Personen findet die 121 verschiedenen Zustände.
Eine Surrogat-ID und ein Ladezeitstempel beschreiben den Ladevorgang, nicht das Team. Sie gehören nie in den
Vergleich.

`SELECT DISTINCT team_name, owner, president, head_coach, general_manager` liefert dieselbe Anzahl wie der dritte
Schlüssel. `DISTINCT` behandelt zwei `NULL` als gleich, wie es `drop_duplicates` tut.

Zwei Vorbehalte. Erstens entfernt `drop_duplicates` auch einen Zustand, der später wiederkommt. Wechselt ein Team
von A zu B und zurück zu A, würde die letzte A-Zeile als Duplikat der ersten entfernt, und du verlierst die
Rückkehr. „Füge nur eine Zeile ein, wenn sich seit dem letzten Lauf etwas geändert hat“ behält sie. In diesen fünf
Tagen geht kein Team zu einem früheren Zustand zurück, deshalb liefern beide Regeln 121 Zeilen, aber das ist eine
Eigenschaft dieser Daten. Zweitens ist `keep='first'` eine Entscheidung: `keep='last'` behält stattdessen die
neueste Kopie jeder Gruppe.

Am billigsten ist es, gar keine Duplikate zu erzeugen. Ein Laden mit Upsert oder mit Einfügen nur bei Änderung
kann ohne Schaden zweimal laufen, darum geht es in <ModuleLink to="pipelines/idempotency" />. Nachträgliches
Aufräumen ist für Daten, die du nicht selbst geladen hast.

<TryThis>

- Wähle _fünf Tage_ und _allen Spalten_. Wie viele Zeilen entfernt `drop_duplicates()`, und warum? Wechsle dann zu
  _allen außer personnel_id_. Welche Spalte hält die fünf Zeilen der Chiefs jetzt noch auseinander?
- Wechsle zu _derselbe Tag, zweimal gelaufen_ und vergleiche alle drei Schlüssel. Welche fangen den zweiten Lauf, und
  welche nicht?
- Wähle _fünf Tage_ und _Team + den vier Personen_. Die Patriots behalten 3 Zeilen. Welche `extraction_date` bleiben
  übrig, und welche Coaches stehen darin? Ändere dann im Python-Code `keep='first'` zu `keep='last'` (der Aufruf ist
  `df.drop_duplicates(subset=[…], keep='last')`). Welches Datum bleibt jetzt bei den Chiefs (2026-12-01), und welches
  beim ersten Zustand der Patriots (2022-09-01)?
- Führe das SQL für beide Szenarien aus. Welche zwei Zahlen liefert es, und welchem Schlüssel entspricht `DISTINCT`?

</TryThis>

Entscheide zuerst, was zwei Zeilen gleich macht, und entferne sie dann. Surrogat-IDs und Ladezeitstempel gehören nie
in diesen Vergleich, und am billigsten ist es, Duplikate gar nicht erst zu erzeugen. Zeilen zuzuordnen, die keine
exakten Kopien sind, etwa dasselbe Team in zwei Schreibweisen, ist ein anderes Problem: siehe <ModuleLink to="cleaning/renames" />. Wie die Teile vor diesem Schritt zusammenpassen, steht in <ModuleLink to="shaping/merges" />, und das Ergebnis in Tabellen zu schreiben ist das nächste Kapitel, <ModuleLink to="load" />.

**Das Wichtigste:** Duplikate gibt es immer relativ zu einem Schlüssel. Wähle die Spalten, die „gleich“ definieren,
lass Surrogat-IDs und Ladezeitstempel weg und bevorzuge ein Laden, das keine Duplikate erzeugt, vor einem, das du
aufräumen musst.
