<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Eine Pipeline, die jeden Tag läuft, braucht eine Aufzeichnung jedes Laufs. Jeder Lauf der Pipeline hier erzeugt einen
ausführlichen Trace, aber niemand liest jeden Morgen 33 Anfragen und über hundert Statements. Ein **Lauf-Log** hält pro Lauf ein
paar Zahlen fest, immer dieselben, damit sich Läufe vergleichen lassen: wann er lief, sein Status, wie lange er
dauerte, wie viele Anfragen er schickte, wie viele Warnungen und Fehler er hatte, wie viele Zeilen jede Tabelle danach
enthält. Ein **Alarm** ist eine Regel auf diesem Log, die jemandem Bescheid gibt, wenn ein Lauf anders aussieht als
die anderen.

Die Zahlen sind von zweierlei Art. Manche betreffen den Lauf: seinen Status, seine Dauer, seine Anfragen. Andere
betreffen die geladenen Daten, etwa die Zeilen je Tabelle oder die Meistertitel aller Teams zusammen, eine Zahl, die
nie sinken sollte.

Unten findest du vier Wochen mit je fünf Läufen, beginnend mit leeren Tabellen. Führe eine Woche aus und schalte dann
Alarme ein und aus.

<Lesson />

In der normalen Woche ist der Status an vier von fünf Tagen „warn“, wegen der 64 Warnungen zu fehlenden Stadien und
Gründungsjahren: Der Status allein unterscheidet einen normalen Tag nicht von einem kaputten (siehe <ModuleLink to="quality/rules" />). Der Alarm „Titel gesunken“ schlägt 2020 und 2022 an, und er ist kein Fehlalarm. Zwischen diesen Tagen
haben die Autoren von Wikipedia geändert, was sie zählen: 2020 nannte die Seite der Packers 4 Meistertitel statt 13,
nur die Super Bowls, und 2022 nannte die Seite der Bears 1 statt 9. In der Pipeline ist nichts kaputtgegangen. In der
Quelle schon.

Am langsamen Tag kommt dank der Wiederholungen jede Seite an, und der Lauf endet wie jeder andere. Nur seine Dauer
verrät ihn: 66 Anfragen und 57,7 Sekunden statt 33 und 12,4. Wiederholungen verstecken Fehler, also halte fest, wie
viele es waren. Der halbe Load endet mit einem Fehler, aber seine Zeilenzahlen sehen gut aus: 32 Teams, 32 Zeilen in
`championships`, und `personnel` ist sogar gewachsen. Und die stille Null besteht jede Prüfung des Laufs: Status,
Dauer und Zeilenzahlen sind normal. Nur eine Zahl über die Daten, Meistertitel, die zusammen 0 ergeben, bemerkt sie.

<TryThis>

- Führe die normale Woche aus. An welchen Tagen schlägt ein Alarm an? Sieh dir die Meistertitel an: Was würdest du
  prüfen, bevor du ihn einen Fehlalarm nennst?
- Führe den langsamen Tag aus. Welche Zahlen im Log zeigen, dass etwas nicht stimmte, obwohl nichts verloren ging?
- Führe den halben Load aus und schalte „fehlgeschlagen“ aus. Welcher der anderen Alarme bemerkt ihn?
- Führe die stille Null aus, mit nur „fehlgeschlagen“, „langsam“ und „geschrumpft“ eingeschaltet. Was sagt dir das Log
  über diese Woche?
- Schreib im SQL-Panel „Titel gesunken“ als Abfrage: Vergleiche die `league_titles` jedes Laufs mit dem Lauf davor
  (`LAG(league_titles) OVER (ORDER BY day)`).

</TryThis>

Das Lauf-Log hier wird aus dem Trace jedes Laufs berechnet, den der Explorer Schritt für Schritt zeigt.

**Das Wichtigste:** Halte nach jedem Lauf dieselben wenigen Zahlen fest, über den Lauf und über die Daten, und schreibe
einen Alarm für jede Art von Fehler, die du erwartest. Ein Status allein übersieht langsame Läufe, halbe Loads und
falsche Daten, die normal aussehen.
