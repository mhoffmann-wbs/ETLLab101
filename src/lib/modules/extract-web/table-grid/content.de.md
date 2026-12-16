<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Die Wikipedia-Seite der National Football League (NFL) hat eine Tabelle ihrer 32 Teams. Die Liga ist in zwei
Conferences geteilt, AFC und NFC, mit je vier Divisions, und auf dem Bildschirm sieht die Tabelle wie ein
ordentliches Rechteck aus: Jedes Team steht in einer Zeile neben seiner Conference und Division. Das HTML dahinter ist
kein Rechteck. „AFC“ steht dort nur **einmal**, mit `rowspan="16"`, und der Browser zieht diese eine Zelle über 16
Zeilen nach unten. „East“ steht einmal mit `rowspan="4"` da. Die zweite Zeile im HTML, die Miami Dolphins, enthält
deshalb nur zwei Zellen: das Team und seinen Head Coach.

Wenn dein Code die Zellen jeder Zeile von links nach rechts liest, wird die erste Zelle der Dolphins zur
„Conference“. Um zu bekommen, was du auf dem Bildschirm siehst, musst du das **Raster** nachbauen, das der Browser
zeichnet. Geh die Zellen der Reihe nach durch, setze jede in das nächste freie Feld ihrer Zeile und kopiere sie in
jedes Feld, das ihr Span abdeckt.

<Lesson />

Die rot umrandeten Felder sind der Grund, warum der Algorithmus funktioniert. Wenn eine neue Zeile beginnt, können
ihre ersten Felder schon von einer Zelle aus einer Zeile darüber belegt sein. Der Code überspringt sie und setzt erst
dann die erste Zelle der Zeile ein.

<TryThis>

- Geh Schritt für Schritt bis zu den Miami Dolphins (Zeile 2). Warum landen sie in Spalte 2, obwohl sie die erste
  Zelle ihrer Zeile sind? Welche Zellen haben die Spalten 0 und 1 gefüllt?
- Stell **Spans** auf _ignoriert_ und setze alle Zellen ein. Welche Conference haben die Miami Dolphins jetzt? Wie
  viele der 8 Zeilen stimmen noch?
- Stell den **rowspan von „East“** auf 2, mit beachteten Spans. Wo landen die New England Patriots, und welche Spalte
  von Zeile 3 bleibt leer? Ein falscher Span in der Quelle bringt die Zeilen darunter durcheinander, nicht die Zeile,
  in der er steht.
- Öffne den Python-Code und führe ihn mit beachteten und ignorierten Spans aus. Er liest die echte Seite, mit allen
  16 AFC-Zeilen. Sind dieselben Zeilen richtig und falsch wie im Raster oben?

</TryThis>

Code, der diese Tabelle liest, muss genau das tun: die Spalten in der Kopfzeile zählen, ein Raster aus `None`-Feldern
anlegen und es Zelle für Zelle füllen. Erst danach kann er Conference, Division und Team aus den Spalten 0, 1 und 2
lesen. `read_html` von pandas nutzt dieselbe Idee und kann dir die Schleife ersparen. Den Algorithmus zu kennen hilft
trotzdem, wenn eine Tabelle unregelmäßig ist und du sehen willst, warum ein Wert in der falschen Spalte gelandet ist.
(Zuerst kommt, die Tabelle auf der Seite zu finden: <ModuleLink to="extract-web/html-selectors" />.)

**Das Wichtigste:** Eine HTML-Tabelle mit `rowspan` oder `colspan` ist keine Liste von Zeilen. Bau zuerst das Raster
nach: Setze jede Zelle in das nächste freie Feld ihrer Zeile und kopiere sie in jedes Feld, das sie abdeckt. Dann
bedeuten die Spalten, was in den Überschriften steht.
