<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Jeder tägliche Lauf extrahiert pro Team dieselben sieben Angaben: Name, Conference, Division, Owner, President, Head
Coach und General Manager. Am einfachsten speicherst du genau das: eine breite Tabelle mit einer Zeile pro Team und
Lauf. Das funktioniert, und sie wächst jeden Tag um 32 Zeilen, von denen fast alle sagen, was die Zeile von gestern
schon gesagt hat.

Geh unten durch die fünf Läufe. Gezeigt werden zwei Teams: die Kansas City Chiefs, bei denen sich die Personen nie
geändert haben, und die New England Patriots, deren Head Coach zweimal wechselte. Schraffierte Zellen wiederholen nur
die Zeile desselben Teams aus dem Lauf davor.

<Lesson />

Nach fünf Läufen hat die breite Tabelle 160 Zeilen. Die Pipeline speichert dieselbe Information in vier Tabellen:

- `teams` und `conferences` haben je 32 Zeilen und wachsen nie, weil in den Snapshots kein Team seine Conference oder
  Division gewechselt hat.
- `personnel` bekommt nur dann eine Zeile, wenn sich eine der vier Personen geändert hat: 32 Zeilen nach dem ersten
  Lauf, dann 49, 75, 96 und 121. Die Chiefs haben eine Zeile, die Patriots drei (2019 Bill Belichick, 2024 Jerod
  Mayo, 2026 Mike Vrabel).
- Von den 1120 Zellen der breiten Tabelle (7 Spalten, 160 Zeilen) wiederholen 754 nur den Lauf davor.

Nichts geht verloren: Die breite Sicht ist nur ein `JOIN` entfernt, wie das SQL-Panel zeigt (es listet eine Zeile pro
Personalstand). Geändert hat sich, wo jede Angabe steht. Eine Angabe, die einmal gespeichert ist, hat genau eine
Stelle zum Aktualisieren und kann sich nicht selbst widersprechen, und Geschichte gibt es nur dort, wo sich etwas
geändert hat. Wie eine Zeile ihr Team findet, regeln Schlüssel (<ModuleLink to="shaping/keys" />), und die Regel
„nur bei Änderung“ ist ein Upsert (<ModuleLink to="pipelines/idempotency" />). Wird ein Team umbenannt, ist der Name
die eine Stelle, die du korrigierst (<ModuleLink to="cleaning/renames" />).

<TryThis>

- Geh von 1 bis 5 Läufen. Wie viele breite Zeilen und wie viele `personnel`-Zeilen haben die Chiefs am Ende? Und die
  Patriots?
- In welchen Läufen kommt für die Patriots eine `personnel`-Zeile dazu? Welche Zellen der breiten Tabelle sind in
  diesen Zeilen nicht schraffiert?
- Füge im SQL-Panel vor `ORDER BY` die Zeile `WHERE t.team_name = 'New England Patriots'` ein. Wie viele Zeilen
  kommen zurück, und welche Spalte ändert sich zwischen ihnen?
- Füge im Python-Code am Ende `print(len(wide) - len(personnel))` hinzu und führe ihn mit 5 Läufen aus. Was zählt
  die Zahl?

</TryThis>

**Das Wichtigste:** Speichere jede Angabe einmal, und lass die Geschichte nur dort wachsen, wo sich etwas ändert. Eine
breite Tabelle wiederholt in jedem Lauf, was gleich blieb. Aufgeteilt in `teams`, `conferences` und `personnel`
braucht dieselbe Information weit weniger Zeilen, und ein `JOIN` bringt die breite Sicht zurück.
