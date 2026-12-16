<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Eine Pipeline kann ihr Ziel auf zwei Arten laden. Im **Batch** sammelt sie zuerst alles, verarbeitet und lädt es dann
in einem Rutsch, zum Beispiel einmal am Tag. Das Ziel ändert sich auf einmal, ist also immer vollständig und
konsistent, aber nur so aktuell wie der letzte Lauf. Im **Stream** verarbeitet sie jeden Datensatz, sobald er
ankommt. Das Ziel ist frisch, aber solange der Stream läuft, sieht ein Leser nur einen Teil.

Ein Crawl zeigt den Unterschied. Nimm eine Pipeline, die Fakten über die 32 Teams der National Football League (NFL)
von Wikipedia sammelt. Sie holt die NFL-Seite, die die Teams auflistet, und dann die eigene Seite jedes Teams,
nacheinander, und lädt eine Zeile je Team in eine Tabelle `teams`. Jede Seite kommt zu einer bekannten Zeit an. Die
Zeiten sind simuliert, mit einer höflichen Pause von 100 ms vor jeder Anfrage (<ModuleLink to="extract-web/polite-scraping" /> erklärt,
warum). Bewege den Regler und vergleiche die beiden Tabellen `teams` zur
Zeit t.

<Lesson />

Der Crawl ist nach 12,4 s fertig. Bis dahin ist die Batch-Tabelle leer und die Streaming-Tabelle wächst. Bei 6,2 s
enthält Streaming 15 der 32 Teams und Batch keines. Bei 9 s sind es 23 gegen 0. Keine der beiden Tabellen ist falsch:
Sie beantworten verschiedene Fragen. Streaming sagt „Was wissen wir bisher?“, Batch sagt „Was war der letzte
vollständige Stand?“.

<TryThis>

- Halte den Regler bei 6,2 s an. Was zeigt ein Bericht auf der Streaming-Tabelle, und ist er falsch? Was würde er auf
  der Batch-Tabelle zeigen?
- Zu welcher Zeit zeigt die Batch-Tabelle zum ersten Mal die New England Patriots? Wann zeigt sie die
  Streaming-Tabelle?
- Du brauchst einen wöchentlichen Bericht über alle Head Coaches. Welchen Modus wählst du, und warum?
- Eine Streaming-Pipeline läuft ewig und bekommt Datensätze einzeln. Was braucht sie, das ein Batch nie braucht? Denke
  an die Reihenfolge der Datensätze, an denselben Datensatz, der zweimal ankommt, und an einen Absturz.

</TryThis>

Für diese Daten ist Batch die natürliche Wahl. Die Infobox einer Teamseite, der Kasten mit Fakten rechts, ändert sich
ein paar Mal pro Saison, also reicht ein Lauf am Tag. Streaming-Quellen gibt es aber: Wikimedia veröffentlicht jede
Bearbeitung seiner Wikis als Live-Ereignisstrom, genannt EventStreams (der Strom `recentchange`). So sieht die Quelle
einer Streaming-Pipeline aus: Ereignisse, die immer weiter kommen, ohne „letzte Seite“. Führe den Python-Code aus, um
denselben Gegensatz mit einem Generator zu sehen: Er lädt 4 Teams einzeln, dann einmal am Ende.

**Fazit:** Batch lädt alles auf einmal und ist konsistent, aber alt. Streaming lädt jeden Datensatz, wenn er ankommt,
und ist frisch, aber während des Laufs unvollständig. Wähle den Modus, der zur Änderungsrate der Daten und zur nötigen
Frische für die Leser passt.
