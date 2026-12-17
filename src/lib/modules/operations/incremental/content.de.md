<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Bisher beginnt jeder Lauf bei null: Er lädt alle 33 Seiten herunter und schreibt alle 128 Zeilen. Läuft eine Pipeline
jeden Tag, ist das meiste davon dasselbe wie am Vortag. Ein **inkrementeller Load** erledigt nur den Teil, der sich
geändert hat. Es gibt zwei übliche Wege, diesen Teil zu finden.

Ein **Watermark** ist eine Markierung der Quelle, die mit jeder Änderung wächst: ein Zeitpunkt „zuletzt geändert“,
eine hochzählende ID oder, bei Wikipedia, die Revisions-ID einer Seite. Nach jedem Lauf speicherst du die höchste, die
du gesehen hast, und der nächste Lauf fragt nur nach Neuerem. Das spart Downloads und Schreibvorgänge, braucht aber
eine Markierung, der du trauen kannst, und die Markierung ist nur so fein, wie die Quelle sie macht: Eine
Revisions-ID gilt für eine ganze Seite.

Ein **Hash** braucht keine Hilfe der Quelle. Du lädst herunter und extrahierst wie immer, berechnest für jede Zeile
einen kurzen Fingerabdruck, vergleichst ihn mit dem nach dem letzten Lauf gespeicherten Hash und schreibst nur die
Zeilen, deren Hash abweicht. Das spart Schreibvorgänge, keine Downloads.

Unten findest du die vier Schritte zwischen den Snapshot-Tagen. Wähle einen Schritt und eine Strategie.

<Lesson />

Die Snapshot-Tage liegen ein bis zwei Jahre auseinander, und jede der 33 Seiten wurde dazwischen bearbeitet. Also
sieht der Watermark bei jedem Schritt 33 neue Revisionen und spart nichts. Wie viel ein Watermark spart, hängt davon
ab, wie oft sich die Quelle ändert, verglichen damit, wie oft du ausführst. Und eine Seite kann eine neue Revision für
eine Änderung weit weg von der Infobox bekommen, die keine deiner Zeilen ändert.

Der Hash schreibt 52 bis 75 der 128 Zeilen. `conferences` wird nur für Teams mit neuem Namen geschrieben, weil kein
Team seine Conference gewechselt hat. Ein Hash sieht jede Änderung, auch solche, die dir egal sind: Von 2019 bis 2020
wurde bei den Jets aus „Spotlight white“ ein „spotlight white“. Hashe nur die Spalten, die dir wichtig sind, oder
normalisiere die Werte vor dem Hashen. Beachte auch, was keine der beiden Strategien sieht: Ein Team, das aus der
Quelle verschwindet, lässt seine alten Zeilen zurück, und nur ein Vergleich der Schlüssel findet sie (siehe <ModuleLink to="quality/reconciliation" />).

<TryThis>

- Lade bei jedem Schritt alles neu: Wie viele Seiten und Zeilen? Wechsle dann zum Watermark. Warum spart er hier
  nichts?
- Wechsle zum Hash jeder Zeile. Welche Tabelle wird am wenigsten geschrieben, und warum?
- Sieh dir bei 2019 → 2020 die Änderungen in `teams` an. Welche davon würdest du lieber nicht schreiben?
- Finde bei 2022 → 2024 die Patriots in `personnel`. Was hat sich geändert?
- Im Python-Panel deckt `row_hash` alle drei Zahlen ab. Lass es nur die League-Zahl hashen (`row[1:2]`) und führe es
  noch einmal aus: Wie viele Zeilen gelten dann noch als geändert?

</TryThis>

Nur geänderte Zeilen zu schreiben, macht die Tabelle `personnel` schon die ganze Zeit: eine neue Zeile nur, wenn sich
etwas geändert hat (siehe <ModuleLink to="load/history" /> und <ModuleLink to="pipelines/idempotency" />).

**Das Wichtigste:** Ein Watermark spart Downloads, braucht aber eine vertrauenswürdige Markierung der Quelle; ein Hash
funktioniert mit jeder Quelle, lädt aber trotzdem alles herunter. Entscheide, welche Spalten als Änderung zählen, und
denk daran, dass keiner von beiden eine Zeile bemerkt, die verschwunden ist.
