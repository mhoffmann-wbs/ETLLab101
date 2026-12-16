<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Angenommen, du sammelst von Wikipedia Fakten über die 32 Teams der National Football League (NFL). Du brauchst 33
Seiten: die NFL-Seite, deren Tabelle die Teams auflistet, und je eine Seite für jedes Team. Dein Code liest drei Arten
von Fakten aus jeder Teamseite, jede mit einer eigenen Funktion: die Basisdaten (Stadt, Stadion, Farben), das Personal
(Eigentümer, Head Coach) und die Meisterschaften. Und jede der drei Funktionen holt die Teamseite **selbst**. Ohne
Cache sind das 1 + 32 × 3 = 97 Anfragen für 33 verschiedene Seiten. Ein Cache ist ein Dict von URL auf Seite: Fragst
du nach einer URL, die du schon hast, bekommst du sie ohne Anfrage zurück.

Eine **höfliche Pause** wartet vor jeder Anfrage, damit sich die Last auf der Seite über die Zeit verteilt. Sie ist
nicht gratis: Der Lauf dauert länger. Darum lohnt es sich, 33 statt 97 Anfragen zu senden. Die Zeiten unten sind
simuliert: Jede Seite hat eine feste Latenz zwischen 150 und 399 ms, deshalb sind die Zahlen bei jedem Lauf gleich.

<Lesson />

Die Kacheln zeigen, wie oft jede Seite benutzt wird. Ein voller Punkt ist eine Anfrage, die rausging, ein hohler Punkt
eine Nutzung, die der Cache beantwortet hat. Ohne Cache hat jede Team-Kachel drei volle Punkte.

Tempo ist nicht der einzige Grund, höflich zu sein. Wikipedias Robot-Richtlinie und die User-Agent-Richtlinie bitten
Bots, sich mit einem aussagekräftigen User-Agent samt Kontaktangabe zu melden, Anfragen nacheinander statt parallel
zu senden und die Seite nicht zu überlasten. Die `robots.txt` sagt Crawlern, welche Pfade sie abrufen dürfen. Die
Texte der Seiten stehen unter CC BY-SA: Nenne die Quelle und gib deine Daten unter derselben Lizenz weiter.

<TryThis>

- Schalte den Cache **aus**. Wie viele Anfragen bekommt jede Teamseite, und wie viele die NFL-Seite?
- Stell die Pause auf **1 s**, mit und ohne Cache. Wie lange dauert jeder Lauf? Vergleiche dann den höflichen Lauf mit
  Cache mit dem Lauf ohne Pause und ohne Cache. Welcher ist schneller, und welcher sendet weniger Anfragen?
- Stell die Pause auf **100 ms** mit Cache und vergleiche sie mit keiner Pause und keinem Cache. Was kostet dich eine
  kurze Pause, wenn du gleichzeitig 64 Anfragen sparst?
- Dein Code sendet 10 Anfragen gleichzeitig statt nacheinander. Sähe die Seite dann weniger Anfragen? Überlege, was sie
  in jeder Sekunde sehen würde und gegen welche der Regeln oben du verstößt.

</TryThis>

Gib deinem Code eine Funktion, die Seiten abruft, und lass jede andere Funktion sie benutzen. Dann gehören User-Agent,
Cache und Pause genau dorthin, und auch die Timeouts und Wiederholungen aus <ModuleLink
to="extract-web/http-requests" />. Führe den Python-Code mit und ohne Cache aus: Er crawlt nur die NFL-Seite und die
ersten 4 Teams, damit er schnell bleibt, und sendet ohne Cache 13 Anfragen, mit Cache 5. Der volle Crawl sendet 97 und 33.

**Das Wichtigste:** Hole jede Seite nur einmal und halte sie im Cache, mach Pausen zwischen den Anfragen, sende sie
nacheinander und gib dich zu erkennen. Du bekommst dieselben Daten mit einem Drittel der Anfragen, und die Seite kann
auch alle anderen bedienen.
