<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Prüfungen auf einem Batch sehen sich die Zeilen an, die ein Lauf gleich laden will (siehe <ModuleLink to="quality/rules" />). Sie sehen nicht, was schon im Ziel steht, und sie sehen keine Zeilen, die es nie in den Batch geschafft
haben. Der **Abgleich** (Reconciliation) schließt diese Lücke: Nach dem Lauf zählst du, was angekommen ist, und
vergleichst es mit der Quelle.

Es gibt zwei Arten zu vergleichen. **Zahlen** sind billig: Die Quelle nennt 32 Teams, also sollten 32 Teamseiten
ankommen, und das Ziel sollte 32 Teams und 32 Zeilen in `championships` enthalten. **Schlüssel** sagen mehr: Welche
Teamnamen stehen im Ziel, aber nicht in der Quelle, und welche stehen in der Quelle, fehlen aber im Ziel? Eine Zahl
kann zufällig stimmen, wenn eine Zeile fehlt und eine andere zu viel ist. Ein Vergleich der Schlüssel nennt beide.

Unten laufen drei Pipelines über die fünf Snapshot-Tage, beginnend mit leeren Tabellen. Eine ist die Referenz. Eine
erkennt ein Team an seinem Namen statt an seinem Franchise. Eine vergisst, die Zeichen `*` und `†` aus den Teamnamen zu
entfernen.

<Lesson />

Die Referenz ist an jedem Tag stimmig. Mit dem Namen als Schlüssel hat jeder Batch genau 32 Zeilen, eine
Zeilenzählung auf dem Batch besteht also jeden Tag. Das Ziel wächst trotzdem: 34 Teams nach dem 2020-09-15 und 35 ab
dem 2022-09-01. Als die Raiders nach Las Vegas zogen und Washington zweimal den Namen wechselte, kam der neue Name als
neues Team hinzu, und der alte blieb. Jede dieser Zeilen ist für sich gültig. Erst der Vergleich des Ziels mit der
Quelle zeigt, dass es „Oakland Raiders“ als Team nicht mehr gibt (siehe <ModuleLink to="cleaning/renames" />).

Ohne Namensbereinigung behalten 10 der 32 Namen ein Zeichen, etwa „Chicago Bears\*†“, also führt die daraus gebaute
URL ins Leere. Nur 22 Teamseiten kommen an, und nur 22 Teams bekommen eine Zeile in `championships`, vom ersten Tag an.
Ab 2020 sammeln sich die alten Namen auch in `teams`, wie bei der Pipeline mit dem Namen als Schlüssel. 2024 wurden
die Zeichen der Bears von „\*†“ zu „†“, und schon das machte sie im Ziel zu einem neuen Team.

<TryThis>

- Führe die Referenz aus, dann die Pipeline mit dem Teamnamen als Schlüssel. An welchem Tag passt das Ziel nicht mehr
  zur Quelle? Welche Namen stehen nur im Ziel?
- Mit dem Namen als Schlüssel sieht eine Prüfung auf dem Batch jeden Tag 32 Zeilen. Warum kann sie das Problem nicht
  bemerken?
- Führe „Namen nicht bereinigt“ aus. Welcher Abgleich schlägt vom ersten Tag an fehl, welcher erst später? Welche
  Namen stehen am 2024-09-01 nur im Ziel?
- Dreh im SQL-Panel nach einem Lauf mit dem Namen als Schlüssel die zweite Abfrage um, sodass sie die Teams der
  Quelle auflistet, die im Ziel fehlen.
- Was sagt `_merge` im Python-Panel für einen Schlüssel, der in beiden Tabellen steht, und was für einen, der nur im
  Ziel steht?

</TryThis>

Die Explorer-Vorlage „Die Umbenennung“ führt die Pipeline mit dem Namen als Schlüssel aus. Ihre Rangliste vergleicht
jede Pipeline Team für Team mit der Referenz, auch das ist ein Abgleich.

**Das Wichtigste:** Vergleiche nach jedem Lauf das Ziel mit der Quelle: Zahlen an jedem Schritt (Seiten, Zeilen,
Tabellen) und Schlüssel, wo es geht. Prüfungen auf dem Batch finden schlechte Zeilen. Der Abgleich findet Zeilen, die
fehlen oder gar nicht da sein sollten.
